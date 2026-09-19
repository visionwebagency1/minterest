import { VERCEL_PROJECT_ID, VERCEL_TEAM_ID, VERCEL_TOKEN } from './env'

/**
 * De Vercel Domains API.
 *
 * Alle klant-sites draaien op een renderer-project. Een nieuwe klant live
 * zetten is daarom geen deploy maar een domein aan dat ene project koppelen.
 * Dit bestand is het enige dat met Vercel praat; de rest van het panel weet
 * alleen van een status en een lijstje DNS-regels.
 *
 * Het token staat server-side, nooit met NEXT_PUBLIC ervoor: wie het heeft, kan
 * domeinen van het project halen.
 */

const BASIS = 'https://api.vercel.com'

export interface DnsRegel {
  type: 'A' | 'CNAME' | 'TXT'
  naam: string
  waarde: string
}

export interface DomeinStatus {
  /** Staat het domein aan het project gekoppeld? */
  gekoppeld: boolean
  /** Heeft Vercel het eigendom bevestigd? */
  geverifieerd: boolean
  /** Wijst de DNS goed? */
  dnsGoed: boolean
  /** Werkt https? Vercel regelt het certificaat zodra de DNS klopt. */
  sslActief: boolean
  /** Wat de klant in zijn DNS moet zetten. */
  instructies: DnsRegel[]
  /** Leesbare fout als er iets misging. */
  fout?: string
}

export const isVercelConfigured = Boolean(VERCEL_TOKEN && VERCEL_PROJECT_ID)

function url(pad: string): string {
  const scheiding = pad.includes('?') ? '&' : '?'
  return VERCEL_TEAM_ID ? `${BASIS}${pad}${scheiding}teamId=${VERCEL_TEAM_ID}` : `${BASIS}${pad}`
}

async function vercel<T>(
  pad: string,
  opties: { method?: string; body?: unknown } = {},
): Promise<{ ok: boolean; data?: T; fout?: string; status: number }> {
  if (!isVercelConfigured) {
    return { ok: false, fout: 'Vercel is niet ingesteld.', status: 0 }
  }

  const res = await fetch(url(pad), {
    method: opties.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${VERCEL_TOKEN}`,
      ...(opties.body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: opties.body ? JSON.stringify(opties.body) : undefined,
    cache: 'no-store',
  })

  const tekst = await res.text()
  const data = tekst ? (JSON.parse(tekst) as T & { error?: { message?: string } }) : undefined

  if (!res.ok) {
    return { ok: false, status: res.status, fout: data?.error?.message ?? `Vercel gaf ${res.status}` }
  }
  return { ok: true, status: res.status, data: data as T }
}

/** Een domein zonder www en zonder poort, zoals de renderer het herkent. */
export function normaliseer(domein: string): string {
  return domein.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0]
}

/** Een kaal domein (minterest.nl) heeft een A-record, een subdomein een CNAME. */
function isApex(domein: string): boolean {
  return domein.split('.').length <= 2
}

/**
 * De standaardregels van Vercel. Het apex-adres en de CNAME-hostnaam zijn vaste
 * waarden van Vercel; de verificatieregels die de API zelf teruggeeft komen er
 * hieronder bij, want die zijn per domein anders.
 */
function standaardRegels(domein: string): DnsRegel[] {
  return isApex(domein)
    ? [
        { type: 'A', naam: '@', waarde: '76.76.21.21' },
        { type: 'CNAME', naam: 'www', waarde: 'cname.vercel-dns.com' },
      ]
    : [{ type: 'CNAME', naam: domein.split('.')[0], waarde: 'cname.vercel-dns.com' }]
}

interface ProjectDomein {
  name: string
  verified: boolean
  verification?: { type: string; domain: string; value: string; reason?: string }[]
}

interface DomeinConfig {
  misconfigured: boolean
}

/** Koppelt het domein aan het renderer-project. Bestaat het al, dan is dat prima. */
export async function domeinToevoegen(domein: string): Promise<DomeinStatus> {
  const naam = normaliseer(domein)

  const toevoegen = await vercel<ProjectDomein>(`/v10/projects/${VERCEL_PROJECT_ID}/domains`, {
    method: 'POST',
    body: { name: naam },
  })

  // 409 betekent: dit domein hangt er al aan. Dat is geen fout maar de
  // gewenste eindtoestand, bijvoorbeeld als iemand twee keer op de knop drukt.
  if (!toevoegen.ok && toevoegen.status !== 409) {
    return {
      gekoppeld: false,
      geverifieerd: false,
      dnsGoed: false,
      sslActief: false,
      instructies: standaardRegels(naam),
      fout: toevoegen.fout,
    }
  }

  return domeinStatus(naam)
}

/** Kijkt hoe het domein ervoor staat: gekoppeld, geverifieerd, DNS, SSL. */
export async function domeinStatus(domein: string): Promise<DomeinStatus> {
  const naam = normaliseer(domein)

  const [project, config] = await Promise.all([
    vercel<ProjectDomein>(`/v9/projects/${VERCEL_PROJECT_ID}/domains/${naam}`),
    vercel<DomeinConfig>(`/v6/domains/${naam}/config`),
  ])

  if (!project.ok) {
    return {
      gekoppeld: false,
      geverifieerd: false,
      dnsGoed: false,
      sslActief: false,
      instructies: standaardRegels(naam),
      fout: project.status === 404 ? undefined : project.fout,
    }
  }

  // Vercel vraagt soms om een extra TXT-regel om eigendom te bewijzen.
  const extra: DnsRegel[] = (project.data?.verification ?? []).map((v) => ({
    type: v.type.toUpperCase() as DnsRegel['type'],
    naam: v.domain,
    waarde: v.value,
  }))

  const dnsGoed = config.ok ? config.data?.misconfigured === false : false
  const geverifieerd = Boolean(project.data?.verified)

  return {
    gekoppeld: true,
    geverifieerd,
    dnsGoed,
    // Vercel regelt het certificaat zodra de DNS klopt en het eigendom vaststaat.
    // Een apart veld daarvoor is er niet, dus dit is de beste benadering.
    sslActief: dnsGoed && geverifieerd,
    instructies: [...standaardRegels(naam), ...extra],
  }
}

/** Haalt het domein weg bij het project, bijvoorbeeld na een opzegging. */
export async function domeinLoskoppelen(domein: string): Promise<{ ok: boolean; fout?: string }> {
  const naam = normaliseer(domein)
  const uit = await vercel(`/v9/projects/${VERCEL_PROJECT_ID}/domains/${naam}`, { method: 'DELETE' })
  if (!uit.ok && uit.status !== 404) return { ok: false, fout: uit.fout }
  return { ok: true }
}
