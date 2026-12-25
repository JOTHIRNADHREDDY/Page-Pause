import { getDocumentParseJob, startDocumentParseJob } from "../_sarvam.js";

const MAX_FILE_BASE64_LENGTH = 4_000_000; // ~3 MB file under Vercel's 4.5 MB body limit
const ALLOWED_MIME_PREFIXES = ["application/pdf", "image/png", "image/jpeg", "image/webp"];

export async function POST(request: Request): Promise<Response> {
  let body: {
    fileBase64?: string;
    fileName?: string;
    mimeType?: string;
  };
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON request body." }, { status: 400 });
  }

  if (!body.fileBase64?.trim()) {
    return Response.json({ ok: false, error: "Provide fileBase64 to parse." }, { status: 400 });
  }
  if (body.fileBase64.length > MAX_FILE_BASE64_LENGTH) {
    return Response.json(
      { ok: false, error: "File is too large. Please upload a PDF or image under 3 MB." },
      { status: 413 },
    );
  }

  const mimeType = (body.mimeType || "application/pdf").toLowerCase();
  if (!ALLOWED_MIME_PREFIXES.some((prefix) => mimeType.startsWith(prefix))) {
    return Response.json(
      { ok: false, error: "Upload a PDF, PNG, JPEG, or WebP file." },
      { status: 400 },
    );
  }

  try {
    const cleanBase64 = body.fileBase64.replace(/^data:[^;]+;base64,/, "").trim();
    const fileBuffer = Buffer.from(cleanBase64, "base64");
    const started = await startDocumentParseJob({
      fileBuffer,
      fileName: body.fileName || "reading-note.pdf",
      mimeType,
    });
    return Response.json({ ok: true, ...started }, { status: 202 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Document AI upload failed.";
    console.error("Sarvam document POST error:", message);
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const jobId = url.searchParams.get("jobId")?.trim();
  if (!jobId) {
    return Response.json({ ok: false, error: "Missing jobId query parameter." }, { status: 400 });
  }

  try {
    const result = await getDocumentParseJob(jobId);
    return Response.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Document AI status check failed.";
    console.error("Sarvam document GET error:", message);
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}
