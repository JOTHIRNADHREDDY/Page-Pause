// Official Sarvam Cowork / Managed Agents webhook receiver.
// Verifies HMAC-SHA256 using Sarvam-Signature + Sarvam-Timestamp over "{timestamp}.{rawBody}"
// when SARVAM_COWORK_WEBHOOK_SECRET (whsec_...) is configured in Vercel env vars.
import crypto from "node:crypto";

const SUPPORTED_EVENTS = [
  "turn.completed",
  "turn.failed",
  "turn.requires_action",
  "approval.decided",
  "reading.digest",
] as const;

export async function GET(): Promise<Response> {
  return Response.json({
    ok: true,
    product: "Sarvam Cowork Webhook Receiver",
    configured: Boolean(process.env.SARVAM_COWORK_WEBHOOK_SECRET?.trim()),
    supportedEvents: SUPPORTED_EVENTS,
    signatureHeaders: ["Sarvam-Signature", "Sarvam-Timestamp"],
    usage:
      "POST signed events from a Sarvam Cowork workspace webhook (HMAC-SHA256 over '{Sarvam-Timestamp}.{rawBody}').",
  });
}

function timingSafeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a.trim().toLowerCase());
  const bufB = Buffer.from(b.trim().toLowerCase());
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(request: Request): Promise<Response> {
  const rawBody = await request.text();
  const secret = process.env.SARVAM_COWORK_WEBHOOK_SECRET?.trim();

  if (secret) {
    const sarvamSig = request.headers.get("sarvam-signature")?.trim() ?? "";
    const sarvamTs = request.headers.get("sarvam-timestamp")?.trim() ?? "";
    const legacySig =
      request.headers.get("x-webhook-signature")?.trim() ??
      request.headers.get("x-sarvam-signature")?.trim() ??
      "";

    let valid = false;
    if (sarvamSig && sarvamTs) {
      const signedPayload = `${sarvamTs}.${rawBody}`;
      const expected = crypto.createHmac("sha256", secret).update(signedPayload).digest("hex");
      valid = timingSafeEqualHex(sarvamSig.replace(/^sha256=/, ""), expected);
    } else if (legacySig) {
      const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
      valid = timingSafeEqualHex(legacySig.replace(/^sha256=/, ""), expected);
    }

    if (!valid) {
      return Response.json({ ok: false, error: "Invalid webhook signature." }, { status: 401 });
    }
  }

  let payload: Record<string, unknown> = {};
  try {
    payload = JSON.parse(rawBody || "{}");
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  const event = String(payload.event ?? payload.type ?? "received");
  const receivedAt = new Date().toISOString();
  console.log("Cowork webhook event received:", {
    event,
    verified: Boolean(secret),
    receivedAt,
  });

  return Response.json({
    ok: true,
    acknowledged: true,
    verified: Boolean(secret),
    event,
    knownEvent: SUPPORTED_EVENTS.includes(event as (typeof SUPPORTED_EVENTS)[number]),
    receivedAt,
  });
}
