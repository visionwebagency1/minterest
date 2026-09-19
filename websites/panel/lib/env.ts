/**
 * Omgevingsvariabelen van het panel. Een plek, leesbare fouten, geen secrets in code.
 * Zie .env.example; zet dezelfde waarden in de Vercel-projectinstellingen.
 */

function clean(value: string | undefined): string | undefined {
  const s = value?.trim()
  if (!s) return undefined
  return s.replace(/^["']|["']$/g, '') || undefined
}

export const SUPABASE_URL = clean(process.env.NEXT_PUBLIC_SUPABASE_URL)
export const SUPABASE_ANON_KEY = clean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)

/**
 * Waar de renderer draait. Het panel stuurt de klant daarheen voor "bekijk
 * voorbeeld", met een kortlopend token in de url.
 */
export const RENDERER_URL =
  clean(process.env.NEXT_PUBLIC_RENDERER_URL) ?? 'http://localhost:3100'

/**
 * De assistent. Alleen server-side: deze sleutel mag nooit in de browser komen,
 * dus geen NEXT_PUBLIC ervoor.
 */
export const ANTHROPIC_API_KEY = clean(process.env.ANTHROPIC_API_KEY)

/**
 * Welk model de assistent draait. Standaard het beste model dat er is: de klant
 * schrijft hier zijn eigen website mee, en een goedkoper model dat de helft van
 * de verzoeken verkeerd begrijpt kost uiteindelijk meer, want dan doet hij het
 * twee keer of belt hij ons.
 */
export const ANTHROPIC_MODEL = clean(process.env.ANTHROPIC_MODEL) ?? 'claude-opus-5'

/**
 * Vercel, voor het koppelen van klantdomeinen aan het renderer-project.
 * Server-side: wie dit token heeft, kan domeinen van het project afhalen.
 */
export const VERCEL_TOKEN = clean(process.env.VERCEL_TOKEN)
export const VERCEL_PROJECT_ID = clean(process.env.VERCEL_PROJECT_ID)
/** Alleen nodig als het project onder een team valt in plaats van een account. */
export const VERCEL_TEAM_ID = clean(process.env.VERCEL_TEAM_ID)

export const isAssistentConfigured = Boolean(ANTHROPIC_API_KEY)

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)

/** Duidelijke fout zodra een sleutel ontbreekt, in plaats van een crash in een query. */
export function requireSupabaseEnv(): { url: string; anonKey: string } {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error(
      'Supabase is niet geconfigureerd. Zet NEXT_PUBLIC_SUPABASE_URL en NEXT_PUBLIC_SUPABASE_ANON_KEY (zie .env.example).',
    )
  }
  return { url: SUPABASE_URL, anonKey: SUPABASE_ANON_KEY }
}
