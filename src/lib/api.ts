// Client side of the data sources. Server functions live in /api (Vercel).

import { offToFood, usdaToFood, hasNutrition, type FoodItem, type UsdaFood, type OffProduct } from './foods'
import { matchCompoundNames } from './compounds'
import type { NutrientKey, Nutrients } from './nutrients'

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  if (!res.ok) {
    let msg = `${res.status}`
    try {
      const body = await res.json()
      msg = body.error ?? msg
    } catch {
      /* ignore */
    }
    throw new Error(msg)
  }
  return res.json() as Promise<T>
}

export type SearchMode = 'basic' | 'brands'

export async function searchFoods(query: string, mode: SearchMode): Promise<FoodItem[]> {
  const data = await getJson<{ foods?: UsdaFood[] }>(
    `/api/usda-search?q=${encodeURIComponent(query)}&mode=${mode}`,
  )
  return (data.foods ?? []).map(usdaToFood).filter(hasNutrition)
}

/** Full USDA record adds household portions (cup, slice, large egg...). */
export async function usdaDetail(fdcId: string): Promise<FoodItem> {
  const data = await getJson<UsdaFood>(`/api/usda-food?id=${encodeURIComponent(fdcId)}`)
  return usdaToFood(data)
}

const OFF_FIELDS = [
  'code', 'product_name', 'product_name_en', 'brands', 'nutriments', 'serving_quantity', 'serving_size',
  'ingredients_text', 'ingredients_text_en', 'additives_tags', 'allergens_tags', 'nova_group', 'image_front_small_url',
].join(',')

/** Barcode lookup: Open Food Facts first (ingredients + additives), USDA branded as backup. */
export async function lookupBarcode(code: string): Promise<FoodItem | null> {
  const clean = code.replace(/\D/g, '')
  try {
    const data = await getJson<{ status?: number; product?: OffProduct }>(
      `https://world.openfoodfacts.org/api/v2/product/${clean}.json?fields=${OFF_FIELDS}`,
    )
    if (data.status === 1 && data.product) {
      const food = offToFood(data.product, clean)
      if (hasNutrition(food)) return food
    }
  } catch {
    /* fall through to USDA */
  }
  try {
    const data = await getJson<{ foods?: UsdaFood[] }>(`/api/usda-search?q=${clean}&mode=brands`)
    const strip = (s?: string) => (s ?? '').replace(/^0+/, '')
    const hit = (data.foods ?? []).find((f) => strip(f.gtinUpc) === strip(clean))
    if (hit) return { ...usdaToFood(hit), barcode: clean }
  } catch {
    /* none */
  }
  return null
}

export interface PhotoItem {
  name: string
  grams: number
  confidence: number
  per100: Nutrients
  compounds: string[]
  note?: string
}

export interface PhotoResult {
  items: PhotoItem[]
  summary?: string
  model?: string
}

interface RawPhotoItem {
  name: string
  grams: number
  confidence?: number
  per100g?: Partial<Record<NutrientKey, number>>
  compounds?: string[]
  note?: string
}

export async function analyzePhoto(imageBase64: string, hint: string): Promise<PhotoResult> {
  const data = await getJson<{ items?: RawPhotoItem[]; summary?: string; model?: string }>('/api/analyze-photo', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ image: imageBase64, hint }),
  })
  return {
    summary: data.summary,
    model: data.model,
    items: (data.items ?? []).map((i) => ({
      name: i.name,
      grams: Math.max(1, Math.round(i.grams || 100)),
      confidence: i.confidence ?? 0.5,
      per100: i.per100g ?? {},
      compounds: matchCompoundNames([...(i.compounds ?? []), i.name]),
      note: i.note,
    })),
  }
}

export interface ApiStatus {
  gemini: boolean
  photo?: string[]
  usda: 'own-key' | 'demo-key'
}

export async function apiStatus(): Promise<ApiStatus | null> {
  try {
    return await getJson<ApiStatus>('/api/status')
  } catch {
    return null
  }
}

/** Shrink a photo before upload: long edge 1024 px, JPEG. Returns base64 without prefix. */
export async function compressImage(file: Blob, maxEdge = 1024, quality = 0.82): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h)
  const dataUrl = canvas.toDataURL('image/jpeg', quality)
  return dataUrl.split(',')[1]
}
