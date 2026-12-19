// GET /api/usda-food?id=171705
// Full USDA record, including household portions (cup, slice, large egg).

const FDC = 'https://api.nal.usda.gov/fdc/v1'

export async function GET(request: Request): Promise<Response> {
  const id = new URL(request.url).searchParams.get('id')?.replace(/\D/g, '')
  if (!id) return Response.json({ error: 'Missing id' }, { status: 400 })
  const key = process.env.USDA_API_KEY || 'DEMO_KEY'
  const res = await fetch(`${FDC}/food/${id}?api_key=${encodeURIComponent(key)}`)
  if (!res.ok) return Response.json({ error: `USDA lookup failed (${res.status})` }, { status: res.status === 429 ? 429 : 502 })
  const f = (await res.json()) as Record<string, unknown>
  return Response.json(
    {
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
      foodPortions: f.foodPortions,
    },
    { headers: { 'cache-control': 'public, s-maxage=604800, stale-while-revalidate=2592000' } },
  )
}
