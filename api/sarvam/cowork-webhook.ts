// Optional Sarvam Cowork webhook receiver for scheduled reading-digest & recall workflows.
// Configure SARVAM_COWORK_WEBHOOK_SECRET in Vercel env vars to verify incoming webhook signatures.
import crypto from "node:crypto";

export async function GET(): Promise<Response> {
  return Response.json({
    ok: true,
    product: "Sarvam Cowork Webhook Receiver",
    configured: Boolean(process.env.SARVAM_COWORK_WEBHOOK_SECRET?.trim()),
    usage: "POST JSON events from a Sarvam Cowork workspace webhook to receive reading-digest triggers.",
  });
}

export async function POST(request: Request): Promise<Response> {
  const rawBody = await request.text();
  const secret = process.env.SARVAM_COWORK_WEBHOOK_SECRET?.trim();

  if (secret) {
    const signature = request.headers.get("x-webhook-signature") ?? request.headers.get("x-sarvam-signature") ?? "";
    const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
    if (!signature || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
      return Response.json({ ok: false, error: "Invalid webhook signature." }, { status: 401 });
    }
  }

  let payload: Record<string, unknown> = {};
  try {
    payload = JSON.parse(rawBody || "{}");
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  console.log("Cowork webhook event received:", {
    event: payload.event ?? payload.type ?? "unknown",
    receivedAt: new Date().toISOString(),
  });

  return Response.json({
    ok: true,
    acknowledged: true,
    event: payload.event ?? payload.type ?? "received",
    receivedAt: new Date().toISOString(),
  });
}
