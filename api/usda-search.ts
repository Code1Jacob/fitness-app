// GET /api/usda-search?q=chicken%20breast&mode=basic|brands
// Proxies USDA FoodData Central so the API key stays on the server.

const FDC = 'https://api.nal.usda.gov/fdc/v1'

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const q = url.searchParams.get('q')?.trim()
  const mode = url.searchParams.get('mode') === 'brands' ? 'brands' : 'basic'
  if (!q) return Response.json({ error: 'Missing search text' }, { status: 400 })

  const key = process.env.USDA_API_KEY || 'DEMO_KEY'
  const res = await fetch(`${FDC}/foods/search?api_key=${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      query: q,
      pageSize: 30,
      dataType: mode === 'brands' ? ['Branded'] : ['Foundation', 'SR Legacy', 'Survey (FNDDS)'],
    }),
  })
  if (!res.ok) {
    const status = res.status === 429 ? 429 : 502
    const error = res.status === 429
      ? 'USDA rate limit hit. Add your own free USDA_API_KEY in Vercel to raise it.'
      : `USDA search failed (${res.status})`
    return Response.json({ error }, { status })
  }
  const data = (await res.json()) as { foods?: Record<string, unknown>[] }
  const foods = (data.foods ?? []).map((f) => ({
    fdcId: f.fdcId,
    description: f.description,
    dataType: f.dataType,
    brandOwner: f.brandOwner,
    brandName: f.brandName,
    gtinUpc: f.gtinUpc,
    ingredients: f.ingredients,
    servingSize: f.servingSize,
    servingSizeUnit: f.servingSizeUnit,
    householdServingFullText: f.householdServingFullText,
    foodNutrients: f.foodNutrients,
    foodMeasures: f.foodMeasures,
  }))
  return Response.json(
    { foods },
    { headers: { 'cache-control': 'public, s-maxage=86400, stale-while-revalidate=604800' } },
  )
}
