import { headers } from 'next/headers'

import { RENDERER_HOST } from './env'

/** De header die de proxy zet met het opgeschoonde host-domein. */
export const SITE_HOST_HEADER = 'x-site-host'

/** Host zonder poort, zonder www, in kleine letters. */
export function normalizeHost(raw: string | null | undefined): string {
  if (!raw) return ''
  return raw.trim().toLowerCase().split(':')[0].replace(/^www\./, '')
}

/** Het host-domein van het huidige verzoek, zoals de proxy het doorgaf. */
export async function currentHost(): Promise<string> {
  const store = await headers()
  return normalizeHost(store.get(SITE_HOST_HEADER) ?? store.get('host'))
}

/**
 * De volledige oorsprong van dit verzoek, bijvoorbeeld https://kapsalonnoor.nl.
 * Gebruikt voor canonical, OG-urls, robots.txt en de sitemap, die per klant-site
 * naar zijn eigen domein moeten wijzen en niet naar dat van de renderer.
 *
 * Het schema leiden we niet af uit x-forwarded-proto. Elke klant-site draait op
 * https, en een verkeerd ingestelde proxy zou anders een http-canonical op een
 * https-site zetten: een stille SEO-fout die niemand opmerkt. Alleen lokaal is
 * http juist, en dat herken je aan de hostnaam.
 */
export async function currentOrigin(): Promise<string> {
  const store = await headers()
  // Bewust de rauwe host-header: die houdt de poort vast, wat lokaal op 3100
  // het verschil is tussen een werkende en een kapotte canonical.
  const host = (store.get('host') || store.get(SITE_HOST_HEADER) || '').replace(/^www\./, '')
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) || host.endsWith('.localhost')
  return `${local ? 'http' : 'https'}://${host}`
}

/**
 * True wanneer het verzoek op de renderer zelf binnenkomt (of op een
 * Vercel-preview-URL) en dus niet bij een klant-site hoort.
 */
export function isPlatformHost(host: string): boolean {
  if (!host) return true
  if (host === normalizeHost(RENDERER_HOST)) return true
  if (host === 'localhost' || host.endsWith('.localhost')) return true
  if (host.endsWith('.vercel.app')) return true
  return false
}
