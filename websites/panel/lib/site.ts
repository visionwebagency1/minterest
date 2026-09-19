import type { SiteContent } from '@minterest/websites-shared'

import { createClient } from './supabase/server'

/**
 * De website van de ingelogde klant, met zijn content en zijn geschiedenis.
 *
 * Er wordt hier bewust niet gefilterd op klant. Dat doet Row Level Security in
 * de database: een klant krijgt alleen zijn eigen rijen terug, ook als hij de
 * query zou kunnen sturen die hij wil. Een admin krijgt alles, en geeft daarom
 * expliciet een site-id mee.
 */

export interface SiteRow {
  id: string
  name: string
  tier: 'start' | 'groei' | 'pro'
  status: string
  primary_domain: string | null
}

export interface ContentRow {
  data: SiteContent | null
  draft: SiteContent | null
  version: number
  published_at: string | null
  draft_updated_at: string | null
}

export interface RevisionRow {
  id: string
  created_at: string
  version: number
  source: 'klant' | 'ai' | 'admin' | 'systeem'
  summary: string | null
}

export interface SiteBundle {
  site: SiteRow
  content: ContentRow
  revisions: RevisionRow[]
}

/**
 * Een site met zijn content en geschiedenis.
 *
 * Zonder id: de eerste (en meestal enige) site van de ingelogde klant. Met id:
 * die ene site, wat als admin elke site betekent en als klant alleen de eigen,
 * want dat bepaalt RLS. Een functie voor beide kanten van het panel.
 */
export async function loadOwnSite(siteId?: string): Promise<SiteBundle | null> {
  const supabase = await createClient()

  let query = supabase
    .from('web_sites')
    .select('id, name, tier, status, primary_domain')
    .order('created_at', { ascending: true })
    .limit(1)

  if (siteId) query = query.eq('id', siteId)

  const { data: site } = await query.maybeSingle<SiteRow>()
  if (!site) return null

  const { data: content } = await supabase
    .from('web_site_content')
    .select('data, draft, version, published_at, draft_updated_at')
    .eq('site_id', site.id)
    .eq('locale', 'nl')
    .maybeSingle<ContentRow>()

  const { data: revisions } = await supabase
    .from('web_content_revisions')
    .select('id, created_at, version, source, summary')
    .eq('site_id', site.id)
    .order('created_at', { ascending: false })
    .limit(10)

  return {
    site,
    content: content ?? {
      data: null,
      draft: null,
      version: 0,
      published_at: null,
      draft_updated_at: null,
    },
    revisions: (revisions as RevisionRow[] | null) ?? [],
  }
}

/** Waar de klant aan werkt: het concept als dat er is, anders de live content. */
export function workingContent(content: ContentRow): SiteContent | null {
  return content.draft ?? content.data
}
