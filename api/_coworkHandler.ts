import crypto from "node:crypto";
import { getSarvamApiKey } from "./_sarvam.js";

const COWORK_BASE = (process.env.SARVAM_MANAGED_AGENTS_BASE_URL?.trim() || "https://chat.sarvamclaw.sarvam.ai").replace(/\/+$/, "");
const DEFAULT_AGENT_NAME = "page-pause-reading-researcher";
const KNOWN_AGENT_ID = "01MAVEZ3SDTKEHZ1QKE0VTGXM3";

type CoworkAgentSummary = {
  id: string;
  name: string;
  description?: string;
  deployState?: string;
  versionState?: string;
  liveVersion?: number | null;
  agentTypes?: string[];
  scope?: string;
};

function coworkHeaders(): Record<string, string> {
  const key = getSarvamApiKey();
  return {
    Authorization: `Bearer ${key}`,
    "X-Panja-Origin": "managed_agents",
    "Content-Type": "application/json",
  };
}

export async function listCoworkAgents(): Promise<CoworkAgentSummary[]> {
  const res = await fetch(`${COWORK_BASE}/v2/agents?limit=50&offset=0`, {
    headers: coworkHeaders(),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Cowork agent list failed (${res.status}): ${errText.slice(0, 180)}`);
  }
  const data = (await res.json()) as { data?: CoworkAgentSummary[] };
  return Array.isArray(data.data) ? data.data : [];
}

export async function resolveCoworkAgent(preferredId?: string): Promise<CoworkAgentSummary | null> {
  const targetId = preferredId?.trim() || process.env.SARVAM_COWORK_AGENT_ID?.trim() || "";
  const agents = await listCoworkAgents();
  if (targetId) {
    const byId = agents.find((a) => a.id === targetId);
    if (byId) return byId;
  }
  return (
    agents.find((a) => a.name === DEFAULT_AGENT_NAME) ??
    agents.find((a) => a.id === KNOWN_AGENT_ID) ??
    agents.find((a) => a.liveVersion != null) ??
    agents[0] ??
    null
  );
}

export async function getCoworkAgentStatus(): Promise<{
  connected: boolean;
  baseUrl: string;
  agent: {
    id: string;
    name: string;
    liveVersion: number | null;
    deployState: string;
    agentTypes: string[];
  } | null;
  error: string | null;
}> {
  try {
    const agent = await resolveCoworkAgent();
    return {
      connected: Boolean(agent),
      baseUrl: COWORK_BASE,
      agent: agent
        ? {
            id: agent.id,
            name: agent.name,
            liveVersion: agent.liveVersion ?? null,
            deployState: agent.deployState ?? "unknown",
            agentTypes: agent.agentTypes ?? [],
          }
        : null,
      error: null,
    };
  } catch (err) {
    return {
      connected: false,
      baseUrl: COWORK_BASE,
      agent: null,
      error: err instanceof Error ? err.message : "Could not reach Sarvam Cowork.",
    };
  }
}

export async function handleCoworkAgents(): Promise<Response> {
  try {
    const agents = await listCoworkAgents();
    return Response.json({ ok: true, agents });
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : "Could not list Cowork agents." },
      { status: 500 },
    );
  }
}

export async function handleCoworkRun(request: Request): Promise<Response> {
  let body: {
    message?: string;
    sessionId?: string;
    agentId?: string;
    context?: {
      interests?: string[];
      motivations?: string[];
      preferredStyle?: string;
      readingBarriers?: string[];
      dailyReadingMinutes?: number;
      preferredLanguage?: string;
      savedBooks?: { title: string; author: string }[];
      recentReflections?: string[];
    };
  };
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON request body." }, { status: 400 });
  }

  const userMessage = String(body.message ?? "").trim().slice(0, 2000);
  if (!userMessage) {
    return Response.json({ ok: false, error: "Enter a research request for Cowork." }, { status: 400 });
  }

  try {
    const agent = await resolveCoworkAgent(body.agentId);
    if (!agent?.id) {
      return Response.json(
        { ok: false, error: "No deployed Sarvam Cowork agent found in this workspace." },
        { status: 404 },
      );
    }

    const headers = coworkHeaders();
    let sessionId = body.sessionId?.trim() || "";
    const isNewSession = !sessionId;

    if (!sessionId) {
      const sessRes = await fetch(`${COWORK_BASE}/v1/conversations`, {
        method: "POST",
        headers,
        body: JSON.stringify({ agentId: agent.id }),
        signal: AbortSignal.timeout(10000),
      });
      if (!sessRes.ok) {
        const errText = await sessRes.text().catch(() => "");
        return Response.json(
          { ok: false, error: `Could not create Cowork session (${sessRes.status}): ${errText.slice(0, 180)}` },
          { status: sessRes.status },
        );
      }
      const sessJson = (await sessRes.json()) as { id?: string };
      sessionId = sessJson.id ?? "";
      if (!sessionId) {
        return Response.json({ ok: false, error: "Cowork returned no session ID." }, { status: 500 });
      }
    }

    // Attach compact Reading DNA context only on the first turn of a session
    let finalText = userMessage;
    if (isNewSession && body.context) {
      const lines: string[] = [];
      if (body.context.interests?.length) lines.push(`Interests: ${body.context.interests.slice(0, 6).join(", ")}`);
      if (body.context.motivations?.length) lines.push(`Goals: ${body.context.motivations.slice(0, 4).join(", ")}`);
      if (body.context.preferredStyle) lines.push(`Preferred style: ${body.context.preferredStyle}`);
      if (body.context.readingBarriers?.length) lines.push(`Avoid/barriers: ${body.context.readingBarriers.slice(0, 4).join(", ")}`);
      if (body.context.dailyReadingMinutes) lines.push(`Daily pace: ~${body.context.dailyReadingMinutes} min/day`);
      if (body.context.preferredLanguage) lines.push(`Preferred language: ${body.context.preferredLanguage}`);
      if (body.context.savedBooks?.length) {
        lines.push(`Saved books: ${body.context.savedBooks.slice(0, 5).map((b) => `${b.title} by ${b.author}`).join("; ")}`);
      }
      if (body.context.recentReflections?.length) {
        lines.push(`Recent reflection snippet: "${body.context.recentReflections[0].slice(0, 220)}"`);
      }
      if (lines.length) {
        finalText = `[Reader context — do not echo verbatim]\n${lines.join("\n")}\n\n[Reader request]\n${userMessage}`;
      }
    }

    const upstream = await fetch(`${COWORK_BASE}/v1/responses`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        id: sessionId,
        agentId: agent.id,
        message: {
          id: crypto.randomUUID(),
          role: "user",
          parts: [{ type: "text", text: finalText }],
        },
      }),
      signal: AbortSignal.timeout(52000),
    });

    if (!upstream.ok || !upstream.body) {
      const errText = await upstream.text().catch(() => "");
      return Response.json(
        { ok: false, error: `Cowork turn failed (${upstream.status}): ${errText.slice(0, 200)}` },
        { status: upstream.status || 502 },
      );
    }

    const encoder = new TextEncoder();
    const metaChunk = encoder.encode(
      `data: ${JSON.stringify({
        type: "cowork-meta",
        agentId: agent.id,
        agentName: agent.name,
        liveVersion: agent.liveVersion ?? null,
        sessionId,
      })}\n\n`,
    );

    const reader = upstream.body.getReader();
    const stream = new ReadableStream({
      async start(controller) {
        controller.enqueue(metaChunk);
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) controller.enqueue(value);
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Stream interrupted.";
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "error", error: msg })}\n\n`));
        } finally {
          controller.close();
        }
      },
      cancel() {
        void reader.cancel();
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : "Could not run Cowork agent." },
      { status: 500 },
    );
  }
}
