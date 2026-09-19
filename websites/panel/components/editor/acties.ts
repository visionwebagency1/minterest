'use server'

import { revalidatePath } from 'next/cache'
import { contentProblems, type SiteContent } from '@minterest/websites-shared'

import { RENDERER_URL } from '@/lib/env'
import { createClient } from '@/lib/supabase/server'

/**
 * De handelingen van de editor.
 *
 * Alles loopt server-side en alles leunt op de database voor de toegang: RLS
 * bepaalt welke rijen deze gebruiker mag raken, en de trigger uit 0018 houdt een
 * klant weg bij de live content. Deze acties hoeven dus niet zelf te bewaken wie
 * er belt; ze hoeven alleen leesbare fouten terug te geven.
 */

/** Wie de wijziging doet. Belandt in de geschiedenis van de site. */
export type Bron = 'klant' | 'admin' | 'ai'

export interface ActionResult {
  ok: boolean
  message?: string
  /** Gevuld bij publiceren als de content nog niet compleet is. */
  problems?: string[]
  /** Gevuld door voorbeeldLink(). */
  url?: string
}

/** Slaat het concept op. Raakt de live site niet. */
export async function conceptOpslaan(siteId: string, content: SiteContent): Promise<ActionResult> {
  const supabase = await createClient()

  const { error } = await supabase
    .from('web_site_content')
    .update({ draft: content, draft_updated_at: new Date().toISOString() })
    .eq('site_id', siteId)
    .eq('locale', 'nl')

  if (error) return { ok: false, message: `Opslaan mislukt: ${error.message}` }

  revalidatePath('/klant/website')
  revalidatePath(`/admin/sites/${siteId}/content`)
  return { ok: true, message: 'Opgeslagen' }
}

/**
 * Zet het concept online. De database doet het echte werk: publish_site_content()
 * kopieert het concept naar de live kolom en legt de vorige versie vast, in een
 * transactie, zodat er nooit een publicatie zonder terugknop bestaat.
 */
export async function online(
  siteId: string,
  content: SiteContent,
  bron: Bron = 'klant',
): Promise<ActionResult> {
  const problems = contentProblems(content)
  if (problems.length > 0) {
    return {
      ok: false,
      message: 'Dit kan nog niet online.',
      problems,
    }
  }

  const bewaard = await conceptOpslaan(siteId, content)
  if (!bewaard.ok) return bewaard

  const supabase = await createClient()
  const { error } = await supabase.rpc('publish_site_content', {
    p_site_id: siteId,
    p_locale: 'nl',
    p_source: bron,
    p_summary: bron === 'admin' ? 'Wijziging door Minterest' : 'Wijziging via de editor',
  })

  if (error) return { ok: false, message: `Online zetten mislukt: ${error.message}` }

  revalidatePath('/klant/website')
  revalidatePath(`/admin/sites/${siteId}/content`)
  return { ok: true, message: 'De website is bijgewerkt' }
}

/** Gooit het concept weg en gaat terug naar wat er online staat. */
export async function conceptWeggooien(siteId: string): Promise<ActionResult> {
  const supabase = await createClient()

  const { error } = await supabase
    .from('web_site_content')
    .update({ draft: null, draft_updated_at: null })
    .eq('site_id', siteId)
    .eq('locale', 'nl')

  if (error) return { ok: false, message: `Weggooien mislukt: ${error.message}` }

  revalidatePath('/klant/website')
  return { ok: true, message: 'Je wijzigingen zijn weggegooid' }
}

/**
 * Een voorbeeldlink. Het concept wordt eerst opgeslagen, anders kijkt de klant
 * naar een oudere versie van zijn eigen wijziging.
 */
export async function voorbeeldLink(siteId: string, content: SiteContent): Promise<ActionResult> {
  const bewaard = await conceptOpslaan(siteId, content)
  if (!bewaard.ok) return bewaard

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('create_preview_token', {
    p_site_id: siteId,
    p_minutes: 60,
  })

  if (error || !data) {
    return { ok: false, message: `Voorbeeld maken mislukt: ${error?.message ?? 'onbekende fout'}` }
  }

  return { ok: true, url: `${RENDERER_URL}/voorbeeld/${data as string}` }
}

/**
 * Zet een oude versie terug als concept, niet meteen online. De klant bekijkt
 * hem eerst en publiceert daarna zelf, zoals bij elke andere wijziging.
 */
export async function versieTerugzetten(revisionId: string): Promise<ActionResult> {
  const supabase = await createClient()

  const { error } = await supabase.rpc('restore_content_revision', {
    p_revision_id: revisionId,
  })

  if (error) return { ok: false, message: `Terugzetten mislukt: ${error.message}` }

  revalidatePath('/klant/website')
  return { ok: true, message: 'De oude versie staat klaar als concept' }
}
