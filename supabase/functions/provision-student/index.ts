// Supabase Edge Function: provision-student
// Securely provisions and updates auth.users and public.students for student accounts,
// including admin-initiated password resets and first-login password-change enforcement.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error("Missing Supabase environment secrets");
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // 1. Verify caller authorization
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing Authorization header" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user: caller }, error: userError } = await supabaseAdmin.auth.getUser(token);
    if (userError || !caller) {
      return new Response(JSON.stringify({ error: "Unauthorized session" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 2. Verify caller is strictly an admin (never trust user_metadata)
    const { data: callerProfile } = await supabaseAdmin
      .from("students")
      .select("role")
      .eq("id", caller.id)
      .maybeSingle();

    const isAdmin =
      caller.app_metadata?.role === "admin" ||
      callerProfile?.role === "admin";

    if (!isAdmin) {
      return new Response(JSON.stringify({ error: "Forbidden: Admin privileges required." }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const payload = await req.json();
    const {
      action,
      id,
      email,
      password,
      reset_password,
      must_change_password,
      name,
      phone,
      gender,
      city,
      country,
      timezone,
      age,
      date_of_birth,
      cnic,
      guardian_name,
      guardian_phone,
      notes,
      format,
      cohort_id,
      is_video_restricted,
    } = payload;

    if (!email && !(id && UUID_REGEX.test(String(id)))) {
      return new Response(JSON.stringify({ error: "Email or valid user ID is required." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const cleanEmail = email ? String(email).trim().toLowerCase() : "";

    // 3. Locate existing auth user by UUID or email
    let targetAuthUser = null;
    if (id && UUID_REGEX.test(String(id))) {
      const byId = await supabaseAdmin.auth.admin.getUserById(String(id));
      if (byId?.data?.user) {
        targetAuthUser = byId.data.user;
      }
    }

    if (!targetAuthUser && cleanEmail) {
      // Fast O(1) indexed lookup via public.students first (scales cleanly past 1,000+ users)
      const { data: studentByEmail } = await supabaseAdmin
        .from("students")
        .select("id")
        .eq("email", cleanEmail)
        .maybeSingle();

      if (studentByEmail?.id) {
        const byEmailId = await supabaseAdmin.auth.admin.getUserById(studentByEmail.id);
        if (byEmailId?.data?.user) {
          targetAuthUser = byEmailId.data.user;
        }
      }

      // Paginated fallback scan in case an auth user exists without a public.students row yet
      if (!targetAuthUser) {
        let page = 1;
        while (!targetAuthUser && page <= 20) {
          const listRes = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
          const batch = listRes.data?.users || [];
          targetAuthUser =
            batch.find((u) => (u.email || "").toLowerCase() === cleanEmail) ?? null;
          if (batch.length < 1000) break;
          page++;
        }
      }
    }

    // Handle student deletion action (removes from public.students + auth.users)
    if (action === "delete") {
      const targetId = targetAuthUser?.id || (id && UUID_REGEX.test(String(id)) ? String(id) : null);
      if (!targetId && !cleanEmail) {
        return new Response(JSON.stringify({ error: "Valid student ID or email required for deletion." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: targetProfile } = targetId
        ? await supabaseAdmin.from("students").select("id, role").eq("id", targetId).maybeSingle()
        : await supabaseAdmin.from("students").select("id, role").eq("email", cleanEmail).maybeSingle();

      if (targetAuthUser?.app_metadata?.role === "admin" || targetProfile?.role === "admin") {
        return new Response(JSON.stringify({ error: "Cannot delete administrator account." }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const finalDeleteId = targetId || targetProfile?.id;
      if (finalDeleteId) {
        await supabaseAdmin.from("students").delete().eq("id", finalDeleteId);
      }
      if (targetAuthUser?.id) {
        const { error: delAuthErr } = await supabaseAdmin.auth.admin.deleteUser(targetAuthUser.id);
        if (delAuthErr) throw delAuthErr;
      }

      return new Response(
        JSON.stringify({ success: true, deletedId: finalDeleteId || targetAuthUser?.id }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let passwordUpdated = false;

    if (!targetAuthUser) {
      // Create new student auth user
      const initialPassword = (password && String(password).trim()) || "student123";
      if (initialPassword.length < 6) {
        return new Response(JSON.stringify({ error: "Password must be at least 6 characters." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const mustChange = must_change_password !== undefined ? Boolean(must_change_password) : true;

      const { data: newUser, error: createErr } = await supabaseAdmin.auth.admin.createUser({
        email: cleanEmail,
        password: initialPassword,
        email_confirm: true,
        user_metadata: {
          name: name || "Student",
          must_change_password: mustChange,
        },
        app_metadata: { role: "student" },
      });

      if (createErr) throw createErr;
      targetAuthUser = newUser.user;
      passwordUpdated = true;
    } else {
      // Update existing student auth user (metadata, optional email update, optional password reset)
      if (targetAuthUser.app_metadata?.role === "admin") {
        return new Response(JSON.stringify({ error: "Cannot modify administrator credentials via student provisioning." }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const nextMeta: Record<string, unknown> = {
        ...(targetAuthUser.user_metadata || {}),
      };
      if (name) nextMeta.name = name;
      if (must_change_password !== undefined) {
        nextMeta.must_change_password = Boolean(must_change_password);
      }

      const updateAuthPayload: Record<string, unknown> = {
        user_metadata: nextMeta,
      };

      if (cleanEmail && cleanEmail !== (targetAuthUser.email || "").toLowerCase()) {
        updateAuthPayload.email = cleanEmail;
        updateAuthPayload.email_confirm = true;
      }

      if (reset_password && password && String(password).trim()) {
        const cleanNewPass = String(password).trim();
        if (cleanNewPass.length < 6) {
          return new Response(JSON.stringify({ error: "New password must be at least 6 characters." }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        updateAuthPayload.password = cleanNewPass;
        passwordUpdated = true;
      }

      const { data: updatedUser, error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(
        targetAuthUser.id,
        updateAuthPayload
      );
      if (updateErr) throw updateErr;
      targetAuthUser = updatedUser.user;
    }

    // 4. Fetch existing public.students row (if any) so partial updates preserve cohort/restriction
    const { data: existingProfile } = await supabaseAdmin
      .from("students")
      .select("*")
      .eq("id", targetAuthUser.id)
      .maybeSingle();

    const normalizedFormat =
      format === "onsite" || format === "on-site"
        ? "onsite"
        : format === "hybrid"
        ? "hybrid"
        : format === "online" || format === "live-online"
        ? "online"
        : (existingProfile?.format ?? null);

    const normalizedGender =
      gender === "male" || gender === "female"
        ? gender
        : gender === "" || gender === null
        ? null
        : (existingProfile?.gender ?? null);

    const cleanOptStr = (val: unknown, fallback: string | null = null) => {
      if (val === undefined) return fallback;
      const trimmed = String(val ?? "").trim();
      return trimmed.length > 0 ? trimmed : null;
    };

    const studentRow: Record<string, unknown> = {
      id: targetAuthUser.id,
      email: cleanEmail || targetAuthUser.email,
      name: name || existingProfile?.name || "Student",
      phone: cleanOptStr(phone, existingProfile?.phone ?? null),
      role: existingProfile?.role || "student",
      cohort_id: cohort_id !== undefined ? (cohort_id || null) : (existingProfile?.cohort_id ?? null),
      format: normalizedFormat,
      gender: normalizedGender,
      city: cleanOptStr(city, existingProfile?.city ?? null),
      country: cleanOptStr(country, existingProfile?.country ?? null),
      timezone: cleanOptStr(timezone, existingProfile?.timezone ?? null),
      age:
        age !== undefined
          ? (age === null || age === "" || isNaN(Number(age)) ? null : Math.max(1, Math.min(120, Math.round(Number(age)))))
          : (existingProfile?.age ?? null),
      date_of_birth: cleanOptStr(date_of_birth, existingProfile?.date_of_birth ?? null),
      cnic: cleanOptStr(cnic, existingProfile?.cnic ?? null),
      guardian_name: cleanOptStr(guardian_name, existingProfile?.guardian_name ?? null),
      guardian_phone: cleanOptStr(guardian_phone, existingProfile?.guardian_phone ?? null),
      notes: cleanOptStr(notes, existingProfile?.notes ?? null),
      is_video_restricted:
        is_video_restricted !== undefined
          ? Boolean(is_video_restricted)
          : Boolean(existingProfile?.is_video_restricted ?? false),
    };

    if (existingProfile?.roll_number) {
      studentRow.roll_number = existingProfile.roll_number;
    }

    const { data: student, error: stdErr } = await supabaseAdmin
      .from("students")
      .upsert(studentRow, { onConflict: "id" })
      .select()
      .single();

    if (stdErr) throw stdErr;

    return new Response(
      JSON.stringify({
        success: true,
        passwordUpdated,
        mustChangePassword: Boolean(targetAuthUser.user_metadata?.must_change_password),
        student,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
