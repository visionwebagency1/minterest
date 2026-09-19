import type { DnsRegel, DomeinStatus } from './vercel'
import { createClient } from './supabase/server'

/**
 * De domeinen van een site, zoals ze in de database staan.
 *
 * Vercel is de waarheid over of een domein werkt, maar die vragen we niet bij
 * elke paginaweergave opnieuw: dat is traag en het is een API met limieten. De
 * laatste stand wordt bewaard in web_domains en ververst bij het koppelen en
 * bij een druk op "controleer opnieuw".
 */

export interface DomeinRij {
  id: string
  site_id: string
  name: string
  is_primary: boolean
  vercel_status: 'niet_gekoppeld' | 'toegevoegd' | 'geverifieerd' | 'fout'
  dns_verified: boolean
  ssl_status: 'onbekend' | 'wachtend' | 'actief' | 'fout'
  dns_instructions: DnsRegel[]
  last_checked_at: string | null
  error_message: string | null
}

export async function domeinenVanSite(siteId: string): Promise<DomeinRij[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from('web_domains')
    .select(
      'id, site_id, name, is_primary, vercel_status, dns_verified, ssl_status, dns_instructions, last_checked_at, error_message',
    )
    .eq('site_id', siteId)
    .order('is_primary', { ascending: false })
  return (data as DomeinRij[] | null) ?? []
}

/** Vertaalt wat Vercel zegt naar de velden van web_domains. */
export function naarRij(status: DomeinStatus) {
  return {
    vercel_status: status.fout
      ? ('fout' as const)
      : status.geverifieerd
        ? ('geverifieerd' as const)
        : status.gekoppeld
          ? ('toegevoegd' as const)
          : ('niet_gekoppeld' as const),
    dns_verified: status.dnsGoed,
    ssl_status: status.sslActief
      ? ('actief' as const)
      : status.gekoppeld
        ? ('wachtend' as const)
        : ('onbekend' as const),
    dns_instructions: status.instructies,
    last_checked_at: new Date().toISOString(),
    error_message: status.fout ?? null,
  }
}

/** Werkt het domein helemaal? Dan pas mag de site live. */
export function domeinWerkt(rij: DomeinRij | undefined): boolean {
  return Boolean(rij && rij.dns_verified && rij.vercel_status === 'geverifieerd')
}
