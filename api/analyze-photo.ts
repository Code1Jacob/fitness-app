// POST /api/analyze-photo  { image: base64 JPEG, hint?: string }
// Sends a meal photo to Gemini and returns an itemized nutrition estimate.

const GEMINI = 'https://generativelanguage.googleapis.com/v1beta'

let cachedModels: string[] | null = null

interface ModelInfo {
  name: string
  supportedGenerationMethods?: string[]
}

function versionOf(name: string): number {
  const m = name.match(/^gemini-(\d+(?:\.\d+)?)/)
  return m ? parseFloat(m[1]) : 0
}

/** Pick the newest Flash models this key can use, so the app keeps working as Google renames models. */
async function candidateModels(key: string): Promise<string[]> {
  if (process.env.GEMINI_MODEL) return [process.env.GEMINI_MODEL]
  if (cachedModels) return cachedModels
  try {
    const res = await fetch(`${GEMINI}/models?pageSize=200`, { headers: { 'x-goog-api-key': key } })
    if (res.ok) {
      const data = (await res.json()) as { models?: ModelInfo[] }
      const names = (data.models ?? [])
        .filter((m) => (m.supportedGenerationMethods ?? []).includes('generateContent'))
        .map((m) => m.name.replace(/^models\//, ''))
        .filter((n) => /^gemini-\d+(\.\d+)?-flash/.test(n))
        .filter((n) => !/(image|tts|audio|live|exp|embedding|native|computer|robotics|8b)/.test(n))
      const score = (n: string) => versionOf(n) * 10 + (n.includes('lite') ? 0 : 2) + (n.includes('preview') ? 0 : 1)
      names.sort((a, b) => score(b) - score(a))
      if (names.length) cachedModels = [...names.slice(0, 4), 'gemini-flash-latest']
    }
  } catch {
    /* fall back below */
  }
  return cachedModels ?? ['gemini-flash-latest', 'gemini-2.5-flash', 'gemini-2.5-flash-lite']
}

const NUM = { type: 'NUMBER' }
const PER100_FIELDS = [
  'kcal', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'addedSugar', 'satFat', 'cholesterol', 'omega3',
  'sodium', 'potassium', 'calcium', 'iron', 'magnesium', 'zinc', 'vitA', 'vitC', 'vitD', 'vitE', 'vitK',
  'b6', 'b12', 'folate', 'choline', 'caffeine',
]

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    summary: { type: 'STRING' },
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          grams: NUM,
          confidence: NUM,
          per100g: {
            type: 'OBJECT',
            properties: Object.fromEntries(PER100_FIELDS.map((k) => [k, NUM])),
            required: ['kcal', 'protein', 'carbs', 'fat'],
          },
          compounds: { type: 'ARRAY', items: { type: 'STRING' } },
          note: { type: 'STRING' },
        },
        required: ['name', 'grams', 'confidence', 'per100g', 'compounds'],
      },
    },
  },
  required: ['items'],
}

const PROMPT = `You are a precise nutrition analyst. Identify every distinct food and drink in this photo.
For each item:
- name: specific, including likely preparation (e.g. "grilled chicken thigh, skin on", "white rice, cooked").
- grams: your best estimate of the edible amount visible. Use plate size, utensils and hands for scale.
- confidence: 0 to 1, how sure you are about identity AND amount.
- per100g: nutrients per 100 g of the item as prepared. Use USDA-typical values. Units: kcal; protein, carbs, fat, fiber, sugar, addedSugar, satFat, omega3 in g; cholesterol, sodium, potassium, calcium, iron, magnesium, zinc, vitC, vitE, b6, choline, caffeine in mg; vitA (RAE), vitD, vitK, b12, folate (DFE) in micrograms. Include every micronutrient you can reasonably estimate.
- Account for hidden cooking fat, butter, oil, dressings and sauces when the food looks fried, glossy or dressed.
- compounds: notable compounds likely present, named plainly. Consider: artificial or alternative sweeteners, sugar alcohols, seed oils, palm oil, dairy, gluten, soy, eggs, nuts, caffeine, alcohol, MSG, artificial colors, nitrites, high-fructose corn syrup. Empty list if none.
- note: one short line on what drove the estimate or what is uncertain.
summary: one short line describing the meal.
Do not lecture or judge. Just estimate.`

export async function POST(request: Request): Promise<Response> {
  const key = process.env.GEMINI_API_KEY
  if (!key) return Response.json({ error: 'Photo AI is not set up yet: add GEMINI_API_KEY in Vercel.' }, { status: 503 })

  let body: { image?: string; hint?: string }
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Bad request' }, { status: 400 })
  }
  const image = body.image
  if (!image || image.length > 6_000_000) return Response.json({ error: 'Missing or oversized image' }, { status: 400 })
  const hint = (body.hint ?? '').slice(0, 500)

  const payload = {
    contents: [
      {
        role: 'user',
        parts: [
          { inlineData: { mimeType: 'image/jpeg', data: image } },
          { text: hint ? `${PROMPT}\n\nThe user adds: "${hint}"` : PROMPT },
        ],
      },
    ],
    generationConfig: { temperature: 0.2, responseMimeType: 'application/json', responseSchema: SCHEMA },
  }

  const models = await candidateModels(key)
  let lastError = 'No model available'
  for (const model of models) {
    try {
      const res = await fetch(`${GEMINI}/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        lastError = `${model}: ${res.status}`
        if ([400, 403, 404, 429, 500, 503].includes(res.status)) continue
        break
      }
      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[]
      }
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
      const parsed = JSON.parse(text.replace(/^```json\s*|```\s*$/g, ''))
      return Response.json({ ...parsed, model })
    } catch (e) {
      lastError = `${model}: ${(e as Error).message}`
    }
  }
  const quota = lastError.includes('429')
  return Response.json(
    { error: quota ? 'Free photo AI limit reached for now. Try again in a minute.' : `Photo AI failed (${lastError})` },
    { status: quota ? 429 : 502 },
  )
}
