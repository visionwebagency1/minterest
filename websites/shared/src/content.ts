/**
 * Het contentmodel van een klant-site.
 *
 * Een schema voor alle templates: dezelfde content kan in een ander ontwerp
 * gegoten worden zonder iets te herschrijven, waardoor van template wisselen
 * een veldwijziging is. Templates verschillen in hoe ze dit tonen, niet in wat
 * ze nodig hebben.
 *
 * Dit staat bewust in shared en niet in de renderer, want drie partijen lezen
 * eruit: de renderer rendert het, de editor in het panel maakt er een formulier
 * van, en de assistent schrijft ertegen. Een schema, een waarheid.
 *
 * Spiegelt `web_site_content.data` in Supabase.
 */


export interface OpeningHour {
  /** "Maandag t/m vrijdag" or "Zaterdag". */
  days: string
  /** "08:00 - 17:30" or "Gesloten". */
  time: string
}

export interface Business {
  name: string
  /** One line under the logo, in the footer. */
  claim: string
  phone: string
  email: string
  street: string
  postcode: string
  city: string
  kvk?: string
  hours: OpeningHour[]
  /** Region served, shown by trades and practices. */
  area?: string
}

export interface NavItem {
  label: string
  href: string
}

export interface Hero {
  kicker: string
  title: string
  /** Word in the title that gets the accent treatment. */
  accent?: string
  text: string
  primary: { label: string; href: string }
  secondary?: { label: string; href: string }
  image: string
  /** Three short proof points under the hero. */
  badges: string[]
}

export interface TextImage {
  kicker: string
  title: string
  body: string[]
  image: string
  points?: string[]
}

export interface ServiceItem {
  icon: IconName
  title: string
  text: string
  /** "vanaf € 45" — shown when the sector is used to naming prices. */
  price?: string
}

export interface Services {
  kicker: string
  title: string
  intro: string
  items: ServiceItem[]
}

export interface Testimonial {
  quote: string
  name: string
  role: string
}

export interface StatItem {
  value: string
  label: string
}

/**
 * Wat er in de zoekresultaten en op social komt te staan. Alles optioneel: als
 * de klant het leeg laat, leidt de renderer het af uit zijn bedrijfsnaam en zijn
 * hero. Zo heeft elke site altijd een fatsoenlijke title en description, ook
 * voordat iemand eraan gedacht heeft.
 */
export interface Seo {
  /** Eigen paginatitel. Zonder dit: bedrijfsnaam plus plaats. */
  title?: string
  /** Eigen omschrijving voor Google. Zonder dit: de herotekst. */
  description?: string
  /** Deelafbeelding. Zonder dit: de herofoto. */
  image?: string
}

export interface SiteContent {
  seo?: Seo
  business: Business
  nav: NavItem[]
  hero: Hero
  intro: TextImage
  services: Services
  feature: TextImage
  stats?: StatItem[]
  testimonials: Testimonial[]
  cta: { title: string; text: string; button: string }
}

/** Every icon the templates can name. Keeps content free of JSX. */
export type IconName =
  | 'scissors'
  | 'sparkle'
  | 'brush'
  | 'droplet'
  | 'flame'
  | 'wrench'
  | 'bolt'
  | 'shield'
  | 'leaf'
  | 'tree'
  | 'fence'
  | 'shovel'
  | 'plate'
  | 'coffee'
  | 'wine'
  | 'chef'
  | 'heart'
  | 'hand'
  | 'activity'
  | 'stethoscope'
  | 'chart'
  | 'briefcase'
  | 'calculator'
  | 'compass'
  | 'clock'
  | 'phone'
  | 'mail'
  | 'pin'
  | 'check'
  | 'arrow'
  | 'star'

// ── Werken met content ───────────────────────────────────────────────────────

/**
 * Leest een waarde op een pad als "hero.primary.label" of "services.items.2.title".
 * De editor en de assistent wijzen allebei velden met zo'n pad aan, zodat er een
 * manier is om over een veld te praten.
 */
export function getPath(root: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((value, key) => {
    if (value === null || value === undefined) return undefined
    return (value as Record<string, unknown>)[key]
  }, root)
}

/**
 * Zet een waarde op datzelfde pad en geeft een nieuwe kopie terug. Onderweg
 * ontbrekende objecten en arrays worden aangemaakt, zodat een leeg veld invullen
 * nooit stukloopt op een niet-bestaand tussenniveau.
 */
export function setPath<T>(root: T, path: string, value: unknown): T {
  const keys = path.split('.')

  function walk(node: unknown, index: number): unknown {
    const key = keys[index]
    const last = index === keys.length - 1
    const isIndex = /^\d+$/.test(keys[index + 1] ?? '')

    if (Array.isArray(node)) {
      const copy = [...node]
      const i = Number(key)
      copy[i] = last ? value : walk(copy[i] ?? (isIndex ? [] : {}), index + 1)
      return copy
    }

    const copy = { ...((node as Record<string, unknown>) ?? {}) }
    copy[key] = last ? value : walk(copy[key] ?? (isIndex ? [] : {}), index + 1)
    return copy
  }

  return walk(root, 0) as T
}

/**
 * Wat er mis is met deze content, in gewone taal.
 *
 * Draait op drie plekken met hetzelfde antwoord: in de editor voordat de klant
 * publiceert, bij de assistent voordat die iets wegschrijft, en in de renderer
 * voordat er gerenderd wordt. Een lege lijst betekent: dit kan online.
 */
export function contentProblems(value: unknown): string[] {
  const problems: string[] = []
  if (!value || typeof value !== 'object') return ['Er is nog geen content ingevuld.']

  const c = value as Partial<SiteContent>

  if (!c.business?.name?.trim()) problems.push('De bedrijfsnaam is leeg.')
  if (!c.business?.phone?.trim() && !c.business?.email?.trim()) {
    problems.push('Vul minstens een telefoonnummer of een e-mailadres in, anders kan niemand contact opnemen.')
  }
  if (!c.hero?.title?.trim()) problems.push('De titel bovenaan de pagina is leeg.')
  if (!c.hero?.image?.trim()) problems.push('Er is geen foto bovenaan de pagina gekozen.')
  if (!Array.isArray(c.nav) || c.nav.length === 0) problems.push('Het menu heeft geen enkele link.')
  if (!c.services?.items?.length) problems.push('Er staat nog geen enkele dienst in.')
  if (!c.intro) problems.push('Het blok "over ons" ontbreekt.')
  if (!c.feature) problems.push('Het uitgelichte blok ontbreekt.')
  if (!c.cta?.title?.trim()) problems.push('Het oproepblok onderaan heeft geen titel.')

  return problems
}

/** Kan deze content gerenderd worden? Zelfde regels als contentProblems(). */
export function isRenderableContent(value: unknown): value is SiteContent {
  return contentProblems(value).length === 0
}
