import { cache } from 'react'
import type { SiteByDomain } from '@minterest/websites-shared'

import { TEMPLATE_BY_SLUG, type TemplateEntry } from '@/templates'
import type { SiteContent } from '@/templates/types'
import { isSupabaseConfigured } from './env'
import { getSupabase } from './supabase'

/**
 * Van een domein naar een klant-site.
 *
 * Dit is de kern van de multi-tenant opzet. De proxy geeft het host-domein door,
 * deze laag zoekt daar de site bij en levert het template plus de content. Een
 * nieuwe klant is dus een rij in de database en een domeinkoppeling, geen deploy.
 *
 * De opzoeking loopt via public.get_site_by_domain(), een SECURITY DEFINER
 * functie die alleen live sites en alleen renderbare velden teruggeeft. De
 * renderer draait daardoor met de anon-sleutel en kan nooit bij klantgegevens,
 * facturen of interne referenties.
 */

/** Waarom er niets te renderen valt. Bepaalt welke pagina de bezoeker ziet. */
export type SiteMiss =
  | 'niet_geconfigureerd' // Supabase-sleutels ontbreken (alleen lokaal)
  | 'geen_site' // domein wijst hierheen maar hoort bij geen live site
  | 'geen_template' // site bestaat, maar er is geen (bekend) template gekozen
  | 'geen_content' // site bestaat, maar de content is leeg of niet compleet

export interface LoadedSite {
  row: SiteByDomain
  template: TemplateEntry
  content: SiteContent
}

export type SiteResult = { ok: true; site: LoadedSite } | { ok: false; reason: SiteMiss }

/**
 * Controleert of de opgeslagen JSON echt rendert. De database bewaart content als
 * jsonb en garandeert de vorm dus niet; een half gevulde site mag geen witte
 * pagina of een crash worden, maar een nette melding.
 */
function isRenderable(value: unknown): value is SiteContent {
  if (!value || typeof value !== 'object') return false
  const c = value as Partial<SiteContent>
  return Boolean(
    c.business?.name &&
      c.hero?.title &&
      Array.isArray(c.nav) &&
      c.services?.items?.length &&
      c.intro &&
      c.feature &&
      c.cta,
  )
}

/**
 * Haalt de site op die bij dit domein hoort.
 *
 * Gecachet per verzoek met React cache(), zodat generateMetadata en de pagina
 * zelf samen een query doen in plaats van twee.
 */
export const loadSite = cache(async (host: string): Promise<SiteResult> => {
  if (!host) return { ok: false, reason: 'geen_site' }
  if (!isSupabaseConfigured) return { ok: false, reason: 'niet_geconfigureerd' }

  const { data, error } = await getSupabase()
    .rpc('get_site_by_domain', { host })
    .maybeSingle<SiteByDomain>()

  if (error) {
    // Een fout hier is een storing bij ons, geen 404 voor de bezoeker.
    throw new Error(`Site opzoeken mislukt voor ${host}: ${error.message}`)
  }
  if (!data) return { ok: false, reason: 'geen_site' }

  const template = data.template_slug ? TEMPLATE_BY_SLUG[data.template_slug] : undefined
  if (!template) return { ok: false, reason: 'geen_template' }

  if (!isRenderable(data.content)) return { ok: false, reason: 'geen_content' }

  return { ok: true, site: { row: data, template, content: data.content } }
})
