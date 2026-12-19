// GET /api/status: which server keys are configured (never returns the keys).

export function GET(): Response {
  const photo = [
    process.env.OPENAI_API_KEY ? 'OpenAI' : null,
    process.env.ANTHROPIC_API_KEY ? 'Claude' : null,
    process.env.GEMINI_API_KEY ? 'Gemini' : null,
  ].filter(Boolean)
  return Response.json({
    gemini: photo.length > 0,
    photo,
    usda: process.env.USDA_API_KEY ? 'own-key' : 'demo-key',
  })
}
