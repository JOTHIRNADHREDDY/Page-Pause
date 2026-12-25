import { analyzeWithPrism } from "../_sarvam.js";

export async function POST(request: Request): Promise<Response> {
  let body: { text?: string };
  try {
    body = (await request.json()) as { text?: string };
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON request body." }, { status: 400 });
  }

  if (!body.text?.trim()) {
    return Response.json({ ok: false, error: "Provide text to analyze." }, { status: 400 });
  }

  try {
    const analysis = await analyzeWithPrism(body.text);
    return Response.json({ ok: true, ...analysis });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Sarvam Prism failed.";
    console.error("Sarvam prism route error:", message);
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}
