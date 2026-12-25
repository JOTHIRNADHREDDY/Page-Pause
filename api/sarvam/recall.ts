import { generateRecallWithTokenFactory } from "../_sarvam.js";

export async function POST(request: Request): Promise<Response> {
  let body: {
    reflectionText?: string;
    bookTitle?: string;
    model?: string;
  };
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON request body." }, { status: 400 });
  }

  if (!body.reflectionText?.trim()) {
    return Response.json(
      { ok: false, error: "Write a reflection note before generating recall questions." },
      { status: 400 },
    );
  }

  try {
    const result = await generateRecallWithTokenFactory({
      reflectionText: body.reflectionText,
      bookTitle: body.bookTitle,
      model: body.model,
    });
    return Response.json({ ok: true, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Recall generation failed.";
    console.error("Token Factory recall route error:", message);
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}
