// Supabase Edge Function: manage-admin-users
// Super Admin-only endpoint to list, create, update tab permissions,
// reset passwords, suspend/reactivate, and delete administrator accounts.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const VALID_TAB_IDS = new Set([
  "pathways",
  "courses",
  "assignments",
  "students",
  "access",
  "attendance",
  "fees",
  "schedules",
  "instructors",
  "applications",
  "quotes",
  "library",
  "communications",
  "history",
]);

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function isUserSuperAdmin(authUser: any, profileRole?: string | null): boolean {
  const isAdmin =
    authUser?.app_metadata?.role === "admin" || profileRole === "admin";
  if (!isAdmin) return false;
  // Super Admin has NO tab restrictions (allowed_tabs is null/undefined)
  return !Array.isArray(authUser?.app_metadata?.allowed_tabs);
}

function isUserSuspended(authUser: any): boolean {
  if (!authUser?.banned_until) return false;
  const until = new Date(authUser.banned_until);
  return !isNaN(until.getTime()) && until.getTime() > Date.now();
}

function sanitizeTabs(rawTabs: unknown): string[] {
  if (!Array.isArray(rawTabs)) return [];
  return Array.from(
    new Set(
      rawTabs
        .map((t) => String(t || "").trim())
        .filter((t) => VALID_TAB_IDS.has(t))
    )
  );
}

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

    // 1. Verify caller JWT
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

    // 2. Strictly verify caller is a SUPER ADMIN (role === 'admin' AND no allowed_tabs restriction)
    const { data: callerProfile } = await supabaseAdmin
      .from("students")
      .select("role")
      .eq("id", caller.id)
      .maybeSingle();

    if (!isUserSuperAdmin(caller, callerProfile?.role)) {
      return jsonResponse(
        { error: "Forbidden: Super Admin privileges required." },
        403
      );
    }

    const payload = await req.json();
    const { action } = payload || {};

    // Helper: load all admin accounts (auth.users + public.students)
    const loadAllAdmins = async () => {
      const { data: listData, error: listErr } =
        await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (listErr) throw listErr;

      const { data: adminProfiles } = await supabaseAdmin
        .from("students")
        .select("id, name, email, role")
        .eq("role", "admin");

      const profileById = new Map<string, any>();
      (adminProfiles || []).forEach((p: any) => profileById.set(p.id, p));

      const admins = (listData?.users || [])
        .filter(
          (u: any) =>
            u.app_metadata?.role === "admin" ||
            profileById.get(u.id)?.role === "admin"
        )
        .map((u: any) => {
          const prof = profileById.get(u.id);
          const superAdmin = isUserSuperAdmin(u, prof?.role);
          return {
            id: u.id,
            email: u.email || prof?.email || "",
            name:
              prof?.name ||
              u.user_metadata?.name ||
              (superAdmin ? "Super Administrator" : "Staff Admin"),
            isSuperAdmin: superAdmin,
            allowedTabs: superAdmin
              ? null
              : sanitizeTabs(u.app_metadata?.allowed_tabs),
            isSuspended: isUserSuspended(u),
            bannedUntil: u.banned_until || null,
            lastSignInAt: u.last_sign_in_at || null,
            createdAt: u.created_at || null,
            isCurrentUser: u.id === caller.id,
          };
        })
        .sort((a: any, b: any) => {
          if (a.isSuperAdmin !== b.isSuperAdmin) return a.isSuperAdmin ? -1 : 1;
          return (a.name || "").localeCompare(b.name || "");
        });

      return admins;
    };

    // ── LIST ──
    if (action === "list") {
      const admins = await loadAllAdmins();
      return jsonResponse({ admins });
    }

    // ── CREATE ──
    if (action === "create") {
      const name = String(payload.name || "").trim();
      const email = String(payload.email || "").trim().toLowerCase();
      const password = String(payload.password || "");
      const makeSuperAdmin = Boolean(payload.isSuperAdmin);
      const cleanTabs = makeSuperAdmin ? null : sanitizeTabs(payload.allowedTabs);

      if (!name) return jsonResponse({ error: "Full name is required." }, 400);
      if (!email || !email.includes("@")) {
        return jsonResponse({ error: "A valid email address is required." }, 400);
      }
      if (password.length < 6) {
        return jsonResponse(
          { error: "Password must be at least 6 characters long." },
          400
        );
      }
      if (!makeSuperAdmin && (!cleanTabs || cleanTabs.length === 0)) {
        return jsonResponse(
          { error: "Select at least one admin tab for a Staff Admin account." },
          400
        );
      }

      const appMetadata: Record<string, unknown> = { role: "admin" };
      if (!makeSuperAdmin) {
        appMetadata.allowed_tabs = cleanTabs;
      }

      const { data: created, error: createErr } =
        await supabaseAdmin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { name },
          app_metadata: appMetadata,
        });

      if (createErr || !created?.user) {
        return jsonResponse(
          { error: createErr?.message || "Failed to create admin user." },
          400
        );
      }

      const newId = created.user.id;
      await supabaseAdmin.from("students").upsert(
        {
          id: newId,
          name,
          email,
          role: "admin",
        },
        { onConflict: "id" }
      );

      const admins = await loadAllAdmins();
      return jsonResponse({
        success: true,
        id: newId,
        admins,
      });
    }

    // ── UPDATE (Name, Role, Allowed Tabs) ──
    if (action === "update") {
      const targetId = String(payload.id || "").trim();
      if (!targetId) return jsonResponse({ error: "Admin ID is required." }, 400);

      const name = String(payload.name || "").trim();
      const makeSuperAdmin = Boolean(payload.isSuperAdmin);
      const cleanTabs = makeSuperAdmin ? null : sanitizeTabs(payload.allowedTabs);

      if (!name) return jsonResponse({ error: "Full name is required." }, 400);
      if (!makeSuperAdmin && (!cleanTabs || cleanTabs.length === 0)) {
        return jsonResponse(
          { error: "Select at least one admin tab for a Staff Admin account." },
          400
        );
      }

      const existingAdmins = await loadAllAdmins();
      const target = existingAdmins.find((a: any) => a.id === targetId);
      if (!target) {
        return jsonResponse({ error: "Admin account not found." }, 404);
      }

      if (targetId === caller.id && !makeSuperAdmin) {
        return jsonResponse(
          { error: "You cannot remove Super Admin privileges from your own account." },
          400
        );
      }

      if (target.isSuperAdmin && !makeSuperAdmin) {
        const activeSuperAdmins = existingAdmins.filter(
          (a: any) => a.isSuperAdmin && !a.isSuspended
        );
        if (activeSuperAdmins.length <= 1) {
          return jsonResponse(
            { error: "Cannot demote the last active Super Admin." },
            400
          );
        }
      }

      const { data: authRes } = await supabaseAdmin.auth.admin.getUserById(targetId);
      const prevAppMeta = { ...(authRes?.user?.app_metadata || {}) };
      prevAppMeta.role = "admin";
      if (makeSuperAdmin) {
        prevAppMeta.allowed_tabs = null;
      } else {
        prevAppMeta.allowed_tabs = cleanTabs;
      }

      const prevUserMeta = { ...(authRes?.user?.user_metadata || {}), name };

      const { error: updErr } = await supabaseAdmin.auth.admin.updateUserById(
        targetId,
        {
          app_metadata: prevAppMeta,
          user_metadata: prevUserMeta,
        }
      );

      if (updErr) {
        return jsonResponse({ error: updErr.message }, 400);
      }

      await supabaseAdmin
        .from("students")
        .upsert(
          { id: targetId, name, email: target.email, role: "admin" },
          { onConflict: "id" }
        );

      const admins = await loadAllAdmins();
      return jsonResponse({ success: true, admins });
    }

    // ── RESET PASSWORD ──
    if (action === "reset_password") {
      const targetId = String(payload.id || "").trim();
      const newPassword = String(payload.password || "");
      if (!targetId) return jsonResponse({ error: "Admin ID is required." }, 400);
      if (newPassword.length < 6) {
        return jsonResponse(
          { error: "New password must be at least 6 characters long." },
          400
        );
      }

      const { error: passErr } = await supabaseAdmin.auth.admin.updateUserById(
        targetId,
        { password: newPassword }
      );
      if (passErr) {
        return jsonResponse({ error: passErr.message }, 400);
      }

      return jsonResponse({ success: true });
    }

    // ── SUSPEND / REACTIVATE ──
    if (action === "toggle_suspend") {
      const targetId = String(payload.id || "").trim();
      const suspend = Boolean(payload.suspend);
      if (!targetId) return jsonResponse({ error: "Admin ID is required." }, 400);

      if (targetId === caller.id && suspend) {
        return jsonResponse(
          { error: "You cannot suspend your own Super Admin account." },
          400
        );
      }

      const existingAdmins = await loadAllAdmins();
      const target = existingAdmins.find((a: any) => a.id === targetId);
      if (!target) {
        return jsonResponse({ error: "Admin account not found." }, 404);
      }

      if (suspend && target.isSuperAdmin) {
        const activeSuperAdmins = existingAdmins.filter(
          (a: any) => a.isSuperAdmin && !a.isSuspended
        );
        if (activeSuperAdmins.length <= 1) {
          return jsonResponse(
            { error: "Cannot suspend the last active Super Admin." },
            400
          );
        }
      }

      const { error: banErr } = await supabaseAdmin.auth.admin.updateUserById(
        targetId,
        { ban_duration: suspend ? "876000h" : "none" }
      );
      if (banErr) {
        return jsonResponse({ error: banErr.message }, 400);
      }

      const admins = await loadAllAdmins();
      return jsonResponse({ success: true, admins });
    }

    // ── DELETE ──
    if (action === "delete") {
      const targetId = String(payload.id || "").trim();
      if (!targetId) return jsonResponse({ error: "Admin ID is required." }, 400);

      if (targetId === caller.id) {
        return jsonResponse(
          { error: "You cannot delete your own account." },
          400
        );
      }

      const existingAdmins = await loadAllAdmins();
      const target = existingAdmins.find((a: any) => a.id === targetId);
      if (!target) {
        return jsonResponse({ error: "Admin account not found." }, 404);
      }

      if (target.isSuperAdmin) {
        const activeSuperAdmins = existingAdmins.filter(
          (a: any) => a.isSuperAdmin && !a.isSuspended
        );
        if (activeSuperAdmins.length <= 1) {
          return jsonResponse(
            { error: "Cannot delete the last active Super Admin." },
            400
          );
        }
      }

      await supabaseAdmin.from("students").delete().eq("id", targetId);
      const { error: delErr } = await supabaseAdmin.auth.admin.deleteUser(targetId);
      if (delErr) {
        return jsonResponse({ error: delErr.message }, 400);
      }

      const admins = await loadAllAdmins();
      return jsonResponse({ success: true, admins });
    }

    return jsonResponse({ error: `Unknown action: ${action}` }, 400);
  } catch (err: any) {
    console.error("manage-admin-users error:", err);
    return jsonResponse({ error: err?.message || "Internal server error" }, 500);
  }
});
