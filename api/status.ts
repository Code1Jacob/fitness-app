// GET /api/status: which server keys are configured (never returns the keys).

export function GET(): Response {
  return Response.json({
    gemini: Boolean(process.env.GEMINI_API_KEY),
    usda: process.env.USDA_API_KEY ? 'own-key' : 'demo-key',
  })
}
