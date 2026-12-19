// POST /api/analyze-photo  { image: base64 JPEG, hint?: string }
// Sends a meal photo to a vision AI and returns an itemized nutrition estimate.
// Providers, used in this order when their key is set in Vercel (AI_PROVIDER can force one first):
//   OPENAI_API_KEY (OpenAI) · ANTHROPIC_API_KEY (Claude) · GEMINI_API_KEY (Google, has a free tier)
// If one fails (quota, outage), the next configured provider is tried.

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

type Provider = 'openai' | 'anthropic' | 'gemini'
type Result = { ok: true; data: unknown; model: string } | { ok: false; error: string; quota: boolean }

const KEY_ENV: Record<Provider, string> = { openai: 'OPENAI_API_KEY', anthropic: 'ANTHROPIC_API_KEY', gemini: 'GEMINI_API_KEY' }

function providerOrder(): Provider[] {
  const all: Provider[] = ['openai', 'anthropic', 'gemini']
  const forced = process.env.AI_PROVIDER as Provider | undefined
  const order = forced && all.includes(forced) ? [forced, ...all.filter((p) => p !== forced)] : all
  return order.filter((p) => Boolean(process.env[KEY_ENV[p]]))
}

/** Gemini's schema dialect uses uppercase types; standard JSON Schema uses lowercase. */
function toJsonSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(toJsonSchema)
  if (node && typeof node === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(node)) out[k] = k === 'type' && typeof v === 'string' ? v.toLowerCase() : toJsonSchema(v)
    return out
  }
  return node
}

const userText = (hint: string) => (hint ? `${PROMPT}\n\nThe user adds: "${hint}"` : PROMPT)

async function viaGemini(key: string, image: string, hint: string): Promise<Result> {
  const payload = {
    contents: [{ role: 'user', parts: [{ inlineData: { mimeType: 'image/jpeg', data: image } }, { text: userText(hint) }] }],
    generationConfig: { temperature: 0.2, responseMimeType: 'application/json', responseSchema: SCHEMA },
  }
  let lastError = 'no Gemini model available'
  let quota = false
  for (const model of await candidateModels(key)) {
    try {
      const res = await fetch(`${GEMINI}/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        lastError = `${model}: ${res.status}`
        quota ||= res.status === 429
        if ([400, 403, 404, 429, 500, 503].includes(res.status)) continue
        break
      }
      const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] }
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
      return { ok: true, data: JSON.parse(text.replace(/^```json\s*|```\s*$/g, '')), model }
    } catch (e) {
      lastError = `${model}: ${(e as Error).message}`
    }
  }
  return { ok: false, error: `Gemini ${lastError}`, quota }
}

let cachedOpenAiModel: string | null = null

/** Newest mainline GPT model this key can use, unless OPENAI_MODEL is set. */
async function openAiModel(key: string): Promise<string> {
  if (process.env.OPENAI_MODEL) return process.env.OPENAI_MODEL
  if (cachedOpenAiModel) return cachedOpenAiModel
  try {
    const res = await fetch('https://api.openai.com/v1/models', { headers: { authorization: `Bearer ${key}` } })
    if (res.ok) {
      const data = (await res.json()) as { data?: { id: string }[] }
      const ids = (data.data ?? []).map((m) => m.id)
        .filter((id) => /^gpt-\d+(\.\d+)?(-mini)?$/.test(id))
      const ver = (id: string) => parseFloat(id.slice(4))
      ids.sort((a, b) => ver(b) - ver(a) || (a.includes('mini') ? 1 : -1))
      if (ids[0]) cachedOpenAiModel = ids[0]
    }
  } catch {
    /* fall through */
  }
  return cachedOpenAiModel ?? 'gpt-5'
}

async function viaOpenAI(key: string, image: string, hint: string): Promise<Result> {
  const model = await openAiModel(key)
  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        messages: [{
          role: 'user',
          content: [
            { type: 'text', text: userText(hint) },
            { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${image}`, detail: 'high' } },
          ],
        }],
        response_format: { type: 'json_schema', json_schema: { name: 'meal_estimate', schema: toJsonSchema(SCHEMA) } },
      }),
    })
    if (!res.ok) return { ok: false, error: `OpenAI ${model}: ${res.status}`, quota: res.status === 429 }
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] }
    return { ok: true, data: JSON.parse(data.choices?.[0]?.message?.content ?? '{}'), model }
  } catch (e) {
    return { ok: false, error: `OpenAI ${model}: ${(e as Error).message}`, quota: false }
  }
}

async function viaAnthropic(key: string, image: string, hint: string): Promise<Result> {
  const model = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5'
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model,
        max_tokens: 4000,
        tools: [{ name: 'record_meal', description: 'Record the itemized meal estimate.', input_schema: toJsonSchema(SCHEMA) }],
        tool_choice: { type: 'tool', name: 'record_meal' },
        messages: [{
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image } },
            { type: 'text', text: userText(hint) },
          ],
        }],
      }),
    })
    if (!res.ok) return { ok: false, error: `Claude ${model}: ${res.status}`, quota: res.status === 429 }
    const data = (await res.json()) as { content?: { type: string; input?: unknown }[] }
    const tool = data.content?.find((c) => c.type === 'tool_use')
    if (!tool?.input) return { ok: false, error: `Claude ${model}: no result`, quota: false }
    return { ok: true, data: tool.input, model }
  } catch (e) {
    return { ok: false, error: `Claude ${model}: ${(e as Error).message}`, quota: false }
  }
}

const RUN: Record<Provider, (key: string, image: string, hint: string) => Promise<Result>> = {
  openai: viaOpenAI,
  anthropic: viaAnthropic,
  gemini: viaGemini,
}

export async function POST(request: Request): Promise<Response> {
  const providers = providerOrder()
  if (!providers.length) {
    return Response.json({ error: 'Photo AI is not set up yet: add OPENAI_API_KEY, ANTHROPIC_API_KEY or GEMINI_API_KEY in Vercel, then redeploy.' }, { status: 503 })
  }

  let body: { image?: string; hint?: string }
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Bad request' }, { status: 400 })
  }
  const image = body.image
  if (!image || image.length > 6_000_000) return Response.json({ error: 'Missing or oversized image' }, { status: 400 })
  const hint = (body.hint ?? '').slice(0, 500)

  const errors: string[] = []
  let allQuota = true
  for (const p of providers) {
    const r = await RUN[p](process.env[KEY_ENV[p]] as string, image, hint)
    if (r.ok) return Response.json({ ...(r.data as object), model: r.model, provider: p })
    errors.push(r.error)
    allQuota &&= r.quota
  }
  return Response.json(
    { error: allQuota ? 'Photo AI limit reached for now. Try again in a minute.' : `Photo AI failed (${errors.join('; ')})` },
    { status: allQuota ? 429 : 502 },
  )
}
