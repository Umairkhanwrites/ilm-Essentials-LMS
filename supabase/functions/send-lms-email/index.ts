// Supabase Edge Function: send-lms-email
// Sends branded Ilm Essentials emails via Gmail / Google Workspace SMTP
// using live editable templates from public.message_templates.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.15";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function escapeHtml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderTemplate(str: string, vars: Record<string, unknown> = {}): string {
  if (!str) return "";
  return String(str).replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
    if (vars[key] !== undefined && vars[key] !== null) {
      return String(vars[key]);
    }
    return `{{${key}}}`;
  });
}

function buildBrandedHtmlEmail({
  subject,
  bodyText,
  ctaLabel,
  ctaUrl,
  headerTitle = "ilm essentials",
  headerSubtitle = "Student Learning Portal",
  footerText = "Ilm Essentials LMS",
  isTest = false,
}: {
  subject: string;
  bodyText: string;
  ctaLabel?: string;
  ctaUrl?: string;
  headerTitle?: string;
  headerSubtitle?: string;
  footerText?: string;
  isTest?: boolean;
}) {
  const safeBodyHtml = escapeHtml(bodyText).replace(/\r?\n/g, "<br />");
  const safeCtaLabel = ctaLabel ? escapeHtml(ctaLabel) : "";
  const safeCtaUrl = ctaUrl || "https://learn.ilmessentials.pk/login";
  const safeHeaderTitle = escapeHtml(headerTitle || "ilm essentials");
  const safeHeaderSubtitle = escapeHtml(headerSubtitle || "");
  const safeFooterText = escapeHtml(footerText || "");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F7F4EE;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1A1A2E;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F7F4EE;padding:28px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E8E0D4;box-shadow:0 4px 20px rgba(11,51,36,0.06);">
          <!-- Header -->
          <tr>
            <td style="background-color:#0B3324;padding:24px 28px;">
              <table width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td>
                    <div style="font-size:20px;font-weight:700;color:#FFFFFF;letter-spacing:-0.3px;">${safeHeaderTitle}</div>
                    ${safeHeaderSubtitle ? `<div style="font-size:11px;font-weight:600;color:#D4AF37;text-transform:uppercase;letter-spacing:1.2px;margin-top:3px;">${safeHeaderSubtitle}</div>` : ""}
                  </td>
                  ${isTest ? `<td align="right"><span style="display:inline-block;background:rgba(255,255,255,0.14);color:#FDE68A;font-size:11px;font-weight:700;padding:4px 10px;border-radius:999px;">TEST PREVIEW</span></td>` : ""}
                </tr>
              </table>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:28px 28px 20px 28px;font-size:14px;line-height:1.7;color:#2D2D3F;">
              ${safeBodyHtml}
            </td>
          </tr>
          ${
            safeCtaLabel
              ? `<tr>
            <td style="padding:4px 28px 28px 28px;">
              <a href="${escapeHtml(safeCtaUrl)}" target="_blank" style="display:inline-block;background-color:#0B3324;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:700;padding:12px 24px;border-radius:10px;">
                ${safeCtaLabel}
              </a>
            </td>
          </tr>`
              : ""
          }
          <!-- Footer -->
          ${safeFooterText ? `<tr>
            <td style="background-color:#FAF8F4;border-top:1px solid #EFEAE0;padding:16px 28px;text-align:center;font-size:11px;color:#7A7A8C;">
              ${safeFooterText}
            </td>
          </tr>` : ""}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const smtpHost = Deno.env.get("LMS_SMTP_HOST") || "smtp.gmail.com";
    const smtpPort = Number(Deno.env.get("LMS_SMTP_PORT") || "465");
    const smtpUser = Deno.env.get("LMS_SMTP_USER") || "";
    const smtpPass = Deno.env.get("LMS_SMTP_PASS") || "";
    const fromName = Deno.env.get("LMS_SMTP_FROM_NAME") || "Ilm Essentials";
    const fromEmail = Deno.env.get("LMS_SMTP_FROM_EMAIL") || smtpUser;

    if (!supabaseUrl || !supabaseServiceKey) {
      return jsonResponse({ error: "Missing Supabase environment secrets." }, 500);
    }
    if (!smtpUser || !smtpPass) {
      return jsonResponse({ error: "SMTP email credentials are not configured on the server." }, 500);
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
      .select("role, name")
      .eq("id", caller.id)
      .maybeSingle();

    const isAdmin =
      caller.app_metadata?.role === "admin" || callerProfile?.role === "admin";
    if (!isAdmin) {
      return jsonResponse({ error: "Forbidden: Admin privileges required." }, 403);
    }
    const senderLabel = callerProfile?.name || caller.email || "Administrator";

    const logEmailDelivery = async ({
      recipientEmail,
      tplKey,
      subj,
      status,
      errorMessage = null,
      testFlag = false,
    }: {
      recipientEmail: string;
      tplKey?: string | null;
      subj: string;
      status: "sent" | "failed" | "skipped";
      errorMessage?: string | null;
      testFlag?: boolean;
    }) => {
      try {
        await supabaseAdmin.from("email_logs").insert({
          recipient_email: recipientEmail,
          template_key: tplKey || null,
          subject: subj || "(No Subject)",
          status,
          error_message: errorMessage,
          sent_by: senderLabel,
          is_test: Boolean(testFlag),
        });
      } catch (logErr) {
        console.warn("email_logs insert note:", logErr);
      }
    };

    const payload = await req.json();
    const {
      to,
      templateKey,
      variables = {},
      overrideSubject,
      overrideBody,
      overrideCtaLabel,
      overrideHeaderTitle,
      overrideHeaderSubtitle,
      overrideFooterText,
      isTest = false,
    } = payload || {};

    const recipient = String(to || "").trim().toLowerCase();
    if (!recipient || !recipient.includes("@")) {
      return jsonResponse({ error: "Valid recipient email address is required." }, 400);
    }

    // 2. Load live template from public.message_templates if templateKey provided
    let rawSubject = overrideSubject || "";
    let rawBody = overrideBody || "";
    let rawCta = overrideCtaLabel ?? "";
    let rawHeaderTitle = overrideHeaderTitle ?? "";
    let rawHeaderSubtitle = overrideHeaderSubtitle ?? "";
    let rawFooterText = overrideFooterText ?? "";

    if (templateKey) {
      const { data: tpl } = await supabaseAdmin
        .from("message_templates")
        .select("*")
        .eq("key", templateKey)
        .maybeSingle();

      if (tpl) {
        if (!isTest && tpl.is_enabled === false) {
          await logEmailDelivery({
            recipientEmail: recipient,
            tplKey: templateKey,
            subj: tpl.subject || tpl.default_subject || tpl.name,
            status: "skipped",
            errorMessage: `Template "${tpl.name}" is currently paused.`,
            testFlag: false,
          });
          return jsonResponse({
            success: true,
            skipped: true,
            reason: `Template "${tpl.name}" is currently paused.`,
          });
        }
        if (!rawSubject) rawSubject = tpl.subject || tpl.default_subject || "";
        if (!rawBody) rawBody = tpl.body || tpl.default_body || "";
        if (!rawCta && rawCta !== null) rawCta = tpl.cta_label || tpl.default_cta_label || "";
        if (overrideHeaderTitle === undefined) rawHeaderTitle = tpl.header_title ?? tpl.default_header_title ?? "ilm essentials";
        if (overrideHeaderSubtitle === undefined) rawHeaderSubtitle = tpl.header_subtitle ?? tpl.default_header_subtitle ?? "Student Learning Portal";
        if (overrideFooterText === undefined) rawFooterText = tpl.footer_text ?? tpl.default_footer_text ?? "Ilm Essentials LMS";
      }
    }

    if (!rawSubject || !rawBody) {
      return jsonResponse({ error: "Email subject and body are required." }, 400);
    }

    const finalVars = {
      portal_url: "https://learn.ilmessentials.pk/login",
      ...variables,
    };

    const renderedSubject =
      (isTest ? "[Test] " : "") + renderTemplate(rawSubject, finalVars);
    const renderedBody = renderTemplate(rawBody, finalVars);
    const renderedCta = rawCta ? renderTemplate(rawCta, finalVars) : "";
    const html = buildBrandedHtmlEmail({
      subject: renderedSubject,
      bodyText: renderedBody,
      ctaLabel: renderedCta,
      ctaUrl: String(finalVars.portal_url || "https://learn.ilmessentials.pk/login"),
      headerTitle: renderTemplate(rawHeaderTitle || "ilm essentials", finalVars),
      headerSubtitle: renderTemplate(rawHeaderSubtitle, finalVars),
      footerText: renderTemplate(rawFooterText, finalVars),
      isTest: Boolean(isTest),
    });

    // 3. Send via Gmail / Google Workspace SMTP (TLS)
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    try {
      const info = await transporter.sendMail({
        from: `"${fromName}" <${fromEmail}>`,
        to: recipient,
        replyTo: fromEmail,
        subject: renderedSubject,
        text: `${renderedBody}${renderedCta ? `\n\n${renderedCta}: ${finalVars.portal_url}` : ""}`,
        html,
      });

      await logEmailDelivery({
        recipientEmail: recipient,
        tplKey: templateKey || "custom_broadcast",
        subj: renderedSubject,
        status: "sent",
        testFlag: Boolean(isTest),
      });

      return jsonResponse({
        success: true,
        messageId: info?.messageId || null,
        to: recipient,
        subject: renderedSubject,
      });
    } catch (smtpErr: any) {
      await logEmailDelivery({
        recipientEmail: recipient,
        tplKey: templateKey || "custom_broadcast",
        subj: renderedSubject,
        status: "failed",
        errorMessage: smtpErr?.message || "SMTP delivery failed",
        testFlag: Boolean(isTest),
      });
      throw smtpErr;
    }
  } catch (err: any) {
    console.error("send-lms-email error:", err);
    return jsonResponse(
      { error: err?.message || "Failed to send email via SMTP." },
      500
    );
  }
});
