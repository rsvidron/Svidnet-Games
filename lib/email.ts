// Thin wrapper around Resend. The key only has to live in env var
// RESEND_API_KEY; without it, send() is a no-op that returns a
// "skipped" result, so local dev doesn't need credentials and the
// code path for unconfigured environments stays the same shape as
// the configured one.
import { Resend } from "resend";

type SendResult =
  | { status: "sent"; providerMessageId: string }
  | { status: "failed"; error: string }
  | { status: "skipped"; reason: string };

const FROM = "Svidnet <noreply@svidnet.com>";
// Read from env so a domain change (vote → portal) just needs
// NEXT_PUBLIC_SITE_URL flipped in Railway, not a redeploy.
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://vote.svidnet.com").replace(/\/+$/, "");

let cachedClient: Resend | null = null;
function client(): Resend | null {
  if (cachedClient) return cachedClient;
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  cachedClient = new Resend(key);
  return cachedClient;
}

export async function sendEventReadyEmail(args: {
  to: string;
  recipientName: string | null;
  eventTitle: string;
  eventSlug: string;
  eventDateIso: string | null;
  posterUrl: string | null;
  description: string | null;
}): Promise<SendResult> {
  const c = client();
  if (!c) {
    return {
      status: "skipped",
      reason: "RESEND_API_KEY not configured",
    };
  }

  const eventUrl = `${SITE_URL}/wrestling/${args.eventSlug}`;
  const prettyDate = args.eventDateIso
    ? new Date(args.eventDateIso).toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : null;
  const subject = `Picks are open: ${args.eventTitle}`;
  const greeting = args.recipientName ? `Hey ${args.recipientName},` : "Hey,";

  try {
    const result = await c.emails.send({
      from: FROM,
      to: args.to,
      subject,
      html: renderHtml({
        greeting,
        eventTitle: args.eventTitle,
        eventUrl,
        prettyDate,
        posterUrl: args.posterUrl,
        description: args.description,
      }),
      // Plain-text fallback for Gmail's preview and for text-only clients.
      text: renderText({
        greeting,
        eventTitle: args.eventTitle,
        eventUrl,
        prettyDate,
        description: args.description,
      }),
    });
    if (result.error) {
      return { status: "failed", error: result.error.message };
    }
    return {
      status: "sent",
      providerMessageId: result.data?.id ?? "",
    };
  } catch (e) {
    return {
      status: "failed",
      error: e instanceof Error ? e.message : String(e),
    };
  }
}

// ──────────────────────────────────────────────────────────────────────
// Templates — plain strings instead of a template framework. Emails
// render in the wild (Gmail/Outlook/iOS Mail) so we keep inline styles,
// table-less layout where possible, and tight color choices.
// ──────────────────────────────────────────────────────────────────────
function renderHtml(args: {
  greeting: string;
  eventTitle: string;
  eventUrl: string;
  prettyDate: string | null;
  posterUrl: string | null;
  description: string | null;
}): string {
  const poster = args.posterUrl
    ? `<img src="${escape(args.posterUrl)}" alt="" width="200" style="display:block;border-radius:8px;margin:0 auto 20px;max-width:200px;height:auto;" />`
    : "";
  const date = args.prettyDate
    ? `<p style="margin:0 0 8px;color:#9ca3af;font-size:13px;">${escape(args.prettyDate)}</p>`
    : "";
  const desc = args.description
    ? `<p style="margin:0 0 24px;color:#d4d4d8;font-size:15px;line-height:1.5;">${escape(args.description)}</p>`
    : "";
  return `<!doctype html>
<html>
<body style="margin:0;padding:0;background:#0b0b0b;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#f4f4f5;">
  <div style="max-width:520px;margin:0 auto;padding:32px 24px;">
    <div style="font-size:11px;letter-spacing:0.1em;text-transform:uppercase;color:#f08a1a;font-weight:700;margin-bottom:16px;">Svidnet · Wrestling</div>
    ${poster}
    <h1 style="margin:0 0 8px;font-size:24px;line-height:1.2;color:#ffffff;">${escape(args.eventTitle)}</h1>
    ${date}
    <p style="margin:16px 0 20px;color:#f4f4f5;font-size:16px;">${escape(args.greeting)}</p>
    <p style="margin:0 0 20px;color:#d4d4d8;font-size:15px;line-height:1.5;">Picks are open. Lock in before the bell.</p>
    ${desc}
    <a href="${escape(args.eventUrl)}" style="display:inline-block;background:#f08a1a;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:10px;font-weight:600;font-size:15px;">Submit your picks →</a>
    <p style="margin:32px 0 0;color:#71717a;font-size:12px;line-height:1.5;">
      You're getting this because wrestling emails are on for your account. Turn them off in your <a href="${SITE_URL}/settings" style="color:#a1a1aa;">Svidnet settings</a>.
    </p>
  </div>
</body>
</html>`;
}

function renderText(args: {
  greeting: string;
  eventTitle: string;
  eventUrl: string;
  prettyDate: string | null;
  description: string | null;
}): string {
  const lines = [
    args.greeting,
    "",
    `Picks are open: ${args.eventTitle}`,
  ];
  if (args.prettyDate) lines.push(args.prettyDate);
  lines.push("");
  if (args.description) {
    lines.push(args.description);
    lines.push("");
  }
  lines.push("Lock in before the bell.");
  lines.push("");
  lines.push(args.eventUrl);
  lines.push("");
  lines.push("—");
  lines.push("Manage wrestling emails: " + SITE_URL + "/settings");
  return lines.join("\n");
}

function escape(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
