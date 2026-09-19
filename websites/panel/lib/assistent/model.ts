import { ANTHROPIC_MODEL } from '@/lib/env'

/**
 * Welk model de assistent gebruikt, en wat een gesprek kost.
 *
 * De prijs staat hier omdat de klant een meter in minuten ziet, maar wij willen
 * weten wat het echt kost. Zonder die twee naast elkaar weet je pas of het
 * uitkan als de rekening binnen is.
 *
 * Tarieven per miljoen tokens, in dollars, zoals Anthropic ze rekent. Een
 * cacheschrijfactie kost 1,25 keer de invoerprijs, een cachelezing een tiende.
 * Dat laatste is de reden dat de systeemprompt en het contentschema gecachet
 * worden: die gaan elke beurt mee en zijn samen het grootste deel van de invoer.
 */
interface Tarief {
  invoer: number
  uitvoer: number
}

const TARIEVEN: Record<string, Tarief> = {
  'claude-opus-5': { invoer: 5, uitvoer: 25 },
  'claude-sonnet-5': { invoer: 2, uitvoer: 10 },
  'claude-haiku-4-5': { invoer: 1, uitvoer: 5 },
}

/** Grof, maar goed genoeg om te zien of de prijs van een plan klopt. */
const DOLLAR_NAAR_EURO = 0.92

export const MODEL = ANTHROPIC_MODEL

export interface Verbruik {
  invoer: number
  uitvoer: number
  cacheGeschreven: number
  cacheGelezen: number
}

export function kostenEuro(v: Verbruik, model: string = MODEL): number {
  const tarief = TARIEVEN[model] ?? TARIEVEN['claude-opus-5']
  const dollars =
    ((v.invoer * tarief.invoer +
      v.cacheGeschreven * tarief.invoer * 1.25 +
      v.cacheGelezen * tarief.invoer * 0.1 +
      v.uitvoer * tarief.uitvoer) /
      1_000_000)
  return Number((dollars * DOLLAR_NAAR_EURO).toFixed(4))
}

/**
 * Een uur assistent is 500.000 tokens. Dat is in de praktijk ruim veertig
 * wijzigingsverzoeken, dus een uur voelt voor de klant ook echt als een uur.
 * Staat gelijk aan public.web_ai_tokens_per_minute() in de database.
 */
export const TOKENS_PER_MINUUT = Math.floor(500_000 / 60)

/** Wat deze beurt van de meter afhaalt. Cachelezingen tellen niet mee. */
export function minutenVerbruikt(v: Verbruik): number {
  return Math.round((v.invoer + v.uitvoer) / TOKENS_PER_MINUUT)
}
