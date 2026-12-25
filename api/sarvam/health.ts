import { DEFAULT_SPEAKER, SARVAM_MODELS, TOKEN_FACTORY_MODELS } from "../_sarvam.js";

export async function GET(): Promise<Response> {
  return Response.json(
    {
      configured: Boolean(process.env.SARVAM_API_KEY?.trim()),
      platform: "Token Factory (api.sarvam.ai)",
      models: SARVAM_MODELS,
      tokenFactoryModels: TOKEN_FACTORY_MODELS,
      defaultSpeaker: DEFAULT_SPEAKER,
    },
    {
      headers: { "Cache-Control": "no-store" },
    },
  );
}
