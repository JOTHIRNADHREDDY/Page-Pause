// Official Sarvam Cowork / Managed Agents router & HMAC-SHA256 webhook receiver.
// Keeps total Vercel serverless functions at 12/12 by routing:
//   GET  /api/sarvam/cowork-webhook  -> webhook + live Cowork agent status
//   POST /api/cowork/run             -> ?action=run    (streams real Cowork agent turn)
//   POST /api/cowork/agents          -> ?action=agents (lists workspace Cowork agents)
//   POST /api/sarvam/cowork-webhook  -> HMAC-SHA256 webhook event receiver
import crypto from "node:crypto";
import { getCoworkAgentStatus, handleCoworkAgents, handleCoworkRun } from "../_coworkHandler.js";

export const maxDuration = 60;

const SUPPORTED_EVENTS = [
  "turn.completed",
  "turn.failed",
  "turn.requires_action",
  "approval.decided",
  "reading.digest",
] as const;

export async function GET(): Promise<Response> {
  const agentStatus = await getCoworkAgentStatus();
  return Response.json(
    {
      ok: true,
      product: "Sarvam Cowork (Managed Agents + Webhook Receiver)",
      configured: Boolean(process.env.SARVAM_COWORK_WEBHOOK_SECRET?.trim()),
      agentConnected: agentStatus.connected,
      agent: agentStatus.agent,
      agentError: agentStatus.error,
      supportedEvents: SUPPORTED_EVENTS,
      signatureHeaders: ["Sarvam-Signature", "Sarvam-Timestamp"],
      usage:
        "POST /api/cowork/run to stream a live Cowork agent turn, or POST signed webhook events with Sarvam-Signature + Sarvam-Timestamp.",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

function timingSafeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a.trim().toLowerCase());
  const bufB = Buffer.from(b.trim().toLowerCase());
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(request: Request): Promise<Response> {
  const url = new URL(request.url, "http://localhost");
  const action = url.searchParams.get("action");
  if (action === "run" || url.pathname.endsWith("/cowork/run")) {
    return handleCoworkRun(request);
  }
  if (action === "agents" || url.pathname.endsWith("/cowork/agents")) {
    return handleCoworkAgents();
  }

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
