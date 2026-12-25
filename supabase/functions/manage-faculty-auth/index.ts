// Supabase Edge Function: manage-faculty-auth
// Strictly admin-only endpoint to provision, reset passwords for, or revoke
// Faculty Portal login accounts linked to public.instructors.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const jsonResponse = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!supabaseUrl || !supabaseServiceKey) {
      return jsonResponse({ error: "Missing Supabase environment secrets" }, 500);
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // 1. Verify caller is an authenticated admin
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonResponse({ error: "Missing Authorization header" }, 401);
    }

    const token = authHeader.replace("Bearer ", "");
    const {
      data: { user: caller },
      error: callerErr,
    } = await supabaseAdmin.auth.getUser(token);

    if (callerErr || !caller) {
      return jsonResponse({ error: "Unauthorized session" }, 401);
    }

    const { data: callerProfile } = await supabaseAdmin
      .from("students")
      .select("role")
      .eq("id", caller.id)
      .maybeSingle();

    const isAdmin =
      caller.app_metadata?.role === "admin" || callerProfile?.role === "admin";
    if (!isAdmin) {
      return jsonResponse({ error: "Forbidden: Administrator privileges required." }, 403);
    }

    const payload = await req.json();
    const { action, instructor_id, email, password, name } = payload || {};

    if (!instructor_id) {
      return jsonResponse({ error: "instructor_id is required." }, 400);
    }

    const { data: instRow, error: instErr } = await supabaseAdmin
      .from("instructors")
      .select("*")
      .eq("id", instructor_id)
      .maybeSingle();

    if (instErr || !instRow) {
      return jsonResponse({ error: "Faculty profile not found." }, 404);
    }

    // ACTION 1: Create or Link Faculty Portal Login
    if (action === "create_or_link") {
      const cleanEmail = String(email || instRow.email || "").trim().toLowerCase();
      const cleanPass = String(password || "").trim();
      const displayName = String(name || instRow.name || "Faculty Scholar").trim();

      if (!cleanEmail || !cleanEmail.includes("@")) {
        return jsonResponse({ error: "A valid faculty email address is required." }, 400);
      }
      if (cleanPass.length < 6) {
        return jsonResponse({ error: "Password must be at least 6 characters long." }, 400);
      }

      // Check if an auth user already exists with this email or auth_user_id
      let targetUser = null;
      if (instRow.auth_user_id) {
        const byId = await supabaseAdmin.auth.admin.getUserById(instRow.auth_user_id);
        if (byId?.data?.user) targetUser = byId.data.user;
      }
      if (!targetUser) {
        const listRes = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
        targetUser =
          listRes.data?.users?.find((u) => (u.email || "").toLowerCase() === cleanEmail) ?? null;
      }

      if (targetUser) {
        if (targetUser.app_metadata?.role === "admin") {
          return jsonResponse(
            { error: "This email belongs to an Administrator account and cannot be converted to Faculty." },
            403
          );
        }
        const { data: updated, error: updErr } = await supabaseAdmin.auth.admin.updateUserById(
          targetUser.id,
          {
            email: cleanEmail,
            email_confirm: true,
            password: cleanPass,
            app_metadata: {
              ...(targetUser.app_metadata || {}),
              role: "instructor",
              instructor_id: instRow.id,
            },
            user_metadata: {
              ...(targetUser.user_metadata || {}),
              name: displayName,
              must_change_password: true,
            },
          }
        );
        if (updErr) throw updErr;
        targetUser = updated.user;
      } else {
        const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
          email: cleanEmail,
          password: cleanPass,
          email_confirm: true,
          app_metadata: {
            role: "instructor",
            instructor_id: instRow.id,
          },
          user_metadata: {
            name: displayName,
            must_change_password: true,
          },
        });
        if (createErr) throw createErr;
        targetUser = created.user;
      }

      const { data: updatedInst, error: linkErr } = await supabaseAdmin
        .from("instructors")
        .update({ auth_user_id: targetUser.id, email: cleanEmail })
        .eq("id", instRow.id)
        .select()
        .single();

      if (linkErr) throw linkErr;

      return jsonResponse({
        success: true,
        instructor: updatedInst,
        authUserId: targetUser.id,
        email: cleanEmail,
      });
    }

    // ACTION 2: Reset Faculty Password
    if (action === "reset_password") {
      const cleanPass = String(password || "").trim();
      if (!instRow.auth_user_id) {
        return jsonResponse({ error: "This faculty member does not have an active portal login yet." }, 400);
      }
      if (cleanPass.length < 6) {
        return jsonResponse({ error: "New password must be at least 6 characters long." }, 400);
      }

      const { data: existing, error: fetchErr } = await supabaseAdmin.auth.admin.getUserById(
        instRow.auth_user_id
      );
      if (fetchErr || !existing?.user) {
        return jsonResponse({ error: "Linked auth account not found." }, 404);
      }
      if (existing.user.app_metadata?.role === "admin") {
        return jsonResponse({ error: "Cannot reset an administrator password from Faculty tab." }, 403);
      }

      const { error: updErr } = await supabaseAdmin.auth.admin.updateUserById(
        instRow.auth_user_id,
        {
          password: cleanPass,
          user_metadata: {
            ...(existing.user.user_metadata || {}),
            must_change_password: true,
          },
        }
      );
      if (updErr) throw updErr;

      return jsonResponse({
        success: true,
        email: existing.user.email,
      });
    }

    // ACTION 3: Revoke Faculty Portal Access
    if (action === "revoke_access") {
      if (instRow.auth_user_id) {
        const { data: existing } = await supabaseAdmin.auth.admin.getUserById(instRow.auth_user_id);
        if (existing?.user && existing.user.app_metadata?.role !== "admin") {
          await supabaseAdmin.auth.admin.deleteUser(instRow.auth_user_id);
        }
      }

      const { data: updatedInst, error: unlinkErr } = await supabaseAdmin
        .from("instructors")
        .update({ auth_user_id: null })
        .eq("id", instRow.id)
        .select()
        .single();

      if (unlinkErr) throw unlinkErr;

      return jsonResponse({
        success: true,
        instructor: updatedInst,
      });
    }

    return jsonResponse({ error: `Unsupported action: ${String(action || "")}` }, 400);
  } catch (err) {
    return jsonResponse({ error: err?.message || "Unexpected error in manage-faculty-auth" }, 500);
  }
});
