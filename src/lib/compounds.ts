// The Food Detective catalog: compounds the app notes in every food.
// It never judges; it records so patterns can be found later.

export type CompoundGroup =
  | 'Sweetener' | 'Emulsifier & gum' | 'Preservative' | 'Color' | 'Flavor'
  | 'Fat source' | 'Sugar type' | 'Stimulant' | 'Common trigger'

export interface Compound {
  id: string
  label: string
  group: CompoundGroup
  /** E-numbers as used in Open Food Facts additives_tags, e.g. "e955" */
  e?: string[]
  /** lowercase keywords matched against ingredient text */
  words?: string[]
  /** Open Food Facts allergen tags, e.g. "en:milk" */
  allergens?: string[]
}

export const COMPOUNDS: Compound[] = [
  // Sweeteners
  { id: 'sucralose', label: 'Sucralose', group: 'Sweetener', e: ['e955'], words: ['sucralose', 'splenda'] },
  { id: 'aspartame', label: 'Aspartame', group: 'Sweetener', e: ['e951'], words: ['aspartame'] },
  { id: 'acek', label: 'Acesulfame K', group: 'Sweetener', e: ['e950'], words: ['acesulfame'] },
  { id: 'saccharin', label: 'Saccharin', group: 'Sweetener', e: ['e954'], words: ['saccharin'] },
  { id: 'stevia', label: 'Stevia', group: 'Sweetener', e: ['e960', 'e960a', 'e960b'], words: ['stevia', 'steviol', 'rebaudioside', 'reb a', 'reb m'] },
  { id: 'monkfruit', label: 'Monk fruit', group: 'Sweetener', words: ['monk fruit', 'luo han guo', 'mogroside'] },
  { id: 'allulose', label: 'Allulose', group: 'Sweetener', words: ['allulose'] },
  { id: 'erythritol', label: 'Erythritol', group: 'Sweetener', e: ['e968'], words: ['erythritol'] },
  { id: 'xylitol', label: 'Xylitol', group: 'Sweetener', e: ['e967'], words: ['xylitol'] },
  { id: 'sorbitol', label: 'Sorbitol', group: 'Sweetener', e: ['e420', 'e420i', 'e420ii'], words: ['sorbitol'] },
  { id: 'maltitol', label: 'Maltitol', group: 'Sweetener', e: ['e965'], words: ['maltitol'] },
  { id: 'isomalt', label: 'Isomalt', group: 'Sweetener', e: ['e953'], words: ['isomalt'] },
  { id: 'neotame', label: 'Neotame', group: 'Sweetener', e: ['e961'], words: ['neotame'] },
  // Emulsifiers and gums
  { id: 'carrageenan', label: 'Carrageenan', group: 'Emulsifier & gum', e: ['e407', 'e407a'], words: ['carrageenan'] },
  { id: 'polysorbate80', label: 'Polysorbate 80', group: 'Emulsifier & gum', e: ['e433'], words: ['polysorbate 80', 'polysorbate'] },
  { id: 'cmc', label: 'Cellulose gum (CMC)', group: 'Emulsifier & gum', e: ['e466'], words: ['cellulose gum', 'carboxymethylcellulose', 'carboxymethyl cellulose'] },
  { id: 'monodiglycerides', label: 'Mono- & diglycerides', group: 'Emulsifier & gum', e: ['e471'], words: ['mono- and diglycerides', 'mono and diglycerides', 'monoglycerides'] },
  { id: 'lecithin', label: 'Lecithin', group: 'Emulsifier & gum', e: ['e322', 'e322i'], words: ['lecithin'] },
  { id: 'xanthan', label: 'Xanthan gum', group: 'Emulsifier & gum', e: ['e415'], words: ['xanthan'] },
  { id: 'guar', label: 'Guar gum', group: 'Emulsifier & gum', e: ['e412'], words: ['guar gum'] },
  { id: 'gellan', label: 'Gellan gum', group: 'Emulsifier & gum', e: ['e418'], words: ['gellan'] },
  // Preservatives
  { id: 'benzoate', label: 'Sodium benzoate', group: 'Preservative', e: ['e211'], words: ['sodium benzoate', 'benzoate'] },
  { id: 'sorbate', label: 'Potassium sorbate', group: 'Preservative', e: ['e202'], words: ['potassium sorbate', 'sorbic acid'] },
  { id: 'nitrite', label: 'Nitrites / nitrates', group: 'Preservative', e: ['e249', 'e250', 'e251', 'e252'], words: ['sodium nitrite', 'nitrite', 'nitrate', 'celery powder'] },
  { id: 'bht', label: 'BHA / BHT / TBHQ', group: 'Preservative', e: ['e319', 'e320', 'e321'], words: ['bht', 'bha', 'tbhq'] },
  { id: 'sulfites', label: 'Sulfites', group: 'Preservative', e: ['e220', 'e221', 'e222', 'e223', 'e224', 'e225', 'e226', 'e227', 'e228'], words: ['sulfite', 'sulphite', 'metabisulfite', 'sulfur dioxide'], allergens: ['en:sulphur-dioxide-and-sulphites'] },
  // Colors
  { id: 'red40', label: 'Red 40', group: 'Color', e: ['e129'], words: ['red 40', 'allura red'] },
  { id: 'yellow5', label: 'Yellow 5', group: 'Color', e: ['e102'], words: ['yellow 5', 'tartrazine'] },
  { id: 'yellow6', label: 'Yellow 6', group: 'Color', e: ['e110'], words: ['yellow 6', 'sunset yellow'] },
  { id: 'blue1', label: 'Blue 1', group: 'Color', e: ['e133'], words: ['blue 1', 'brilliant blue'] },
  { id: 'caramelcolor', label: 'Caramel color', group: 'Color', e: ['e150', 'e150a', 'e150b', 'e150c', 'e150d'], words: ['caramel color', 'caramel colour'] },
  { id: 'tio2', label: 'Titanium dioxide', group: 'Color', e: ['e171'], words: ['titanium dioxide'] },
  // Flavor
  { id: 'msg', label: 'MSG', group: 'Flavor', e: ['e621'], words: ['monosodium glutamate', 'msg'] },
  { id: 'naturalflavors', label: 'Natural flavors', group: 'Flavor', words: ['natural flavor', 'natural flavour'] },
  { id: 'artificialflavors', label: 'Artificial flavors', group: 'Flavor', words: ['artificial flavor', 'artificial flavour'] },
  { id: 'yeastextract', label: 'Yeast extract', group: 'Flavor', words: ['yeast extract', 'autolyzed yeast'] },
  // Fats
  { id: 'seedoils', label: 'Seed oils', group: 'Fat source', words: ['seed oil', 'soybean oil', 'canola oil', 'rapeseed oil', 'sunflower oil', 'safflower oil', 'corn oil', 'cottonseed oil', 'grapeseed oil', 'rice bran oil', 'vegetable oil'] },
  { id: 'palmoil', label: 'Palm oil', group: 'Fat source', words: ['palm oil', 'palm kernel', 'palmitate'] },
  { id: 'hydrogenated', label: 'Hydrogenated oil', group: 'Fat source', words: ['hydrogenated'] },
  // Sugar types
  { id: 'hfcs', label: 'High-fructose corn syrup', group: 'Sugar type', words: ['high fructose corn syrup', 'high-fructose corn syrup', 'glucose-fructose'] },
  { id: 'cornsyrup', label: 'Corn syrup', group: 'Sugar type', words: ['corn syrup'] },
  { id: 'maltodextrin', label: 'Maltodextrin', group: 'Sugar type', words: ['maltodextrin'] },
  { id: 'dextrose', label: 'Dextrose', group: 'Sugar type', words: ['dextrose'] },
  // Stimulants
  { id: 'caffeine', label: 'Caffeine', group: 'Stimulant', words: ['caffeine', 'guarana', 'coffee', 'yerba mate', 'green tea extract'] },
  { id: 'alcohol', label: 'Alcohol', group: 'Stimulant', words: ['beer', 'wine', 'vodka', 'whiskey', 'rum', 'tequila', 'liquor', 'ethanol'] },
  // Common triggers
  { id: 'dairy', label: 'Dairy / lactose', group: 'Common trigger', words: ['dairy', 'milk', 'buttermilk', 'whey', 'casein', 'lactose', 'cream', 'cheese', 'yogurt', 'ghee'], allergens: ['en:milk'] },
  { id: 'gluten', label: 'Gluten', group: 'Common trigger', words: ['wheat', 'barley', 'rye', 'malt', 'gluten'], allergens: ['en:gluten'] },
  { id: 'soy', label: 'Soy', group: 'Common trigger', words: ['soy', 'soya'], allergens: ['en:soybeans'] },
  { id: 'eggs', label: 'Eggs', group: 'Common trigger', words: ['egg'], allergens: ['en:eggs'] },
  { id: 'nuts', label: 'Tree nuts / peanuts', group: 'Common trigger', words: ['nut', 'tree nut', 'almond', 'cashew', 'peanut', 'walnut', 'pecan', 'hazelnut', 'pistachio'], allergens: ['en:nuts', 'en:peanuts'] },
  { id: 'inulin', label: 'Inulin / chicory root', group: 'Common trigger', words: ['inulin', 'chicory root', 'chicory fiber'] },
]

export const COMPOUND_BY_ID: Record<string, Compound> = Object.fromEntries(COMPOUNDS.map((c) => [c.id, c]))

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function textHas(text: string, word: string): boolean {
  // word boundary match so "egg" doesn't hit "eggplant" and "malt" doesn't hit "maltodextrin"
  return new RegExp(`(^|[^a-z])${escape(word)}(s|es)?([^a-z]|$)`).test(text)
}

export interface DetectInput {
  ingredientsText?: string
  additivesTags?: string[]
  allergensTags?: string[]
  name?: string
  extraIds?: string[]
}

/** Returns compound ids found, sorted by catalog order. */
export function detectCompounds(input: DetectInput): string[] {
  const text = `${input.ingredientsText ?? ''} ${input.name ?? ''}`.toLowerCase()
  const additives = new Set((input.additivesTags ?? []).map((t) => t.replace(/^en:/, '').toLowerCase()))
  const allergens = new Set(input.allergensTags ?? [])
  const found = new Set<string>(input.extraIds ?? [])
  for (const c of COMPOUNDS) {
    if (c.e?.some((e) => additives.has(e))) found.add(c.id)
    else if (c.allergens?.some((a) => allergens.has(a))) found.add(c.id)
    else if (c.words?.some((w) => textHas(text, w))) found.add(c.id)
  }
  return COMPOUNDS.filter((c) => found.has(c.id)).map((c) => c.id)
}

/** Map free-text compound names (e.g. from the photo AI) to catalog ids. */
export function matchCompoundNames(names: string[]): string[] {
  const joined = names.join(' | ').toLowerCase()
  const byLabel = COMPOUNDS.filter((c) => names.some((n) => n.toLowerCase().includes(c.label.toLowerCase()))).map((c) => c.id)
  return detectCompounds({ ingredientsText: joined, extraIds: byLabel })
}
