/**
 * Types van het abonnementsplatform, een op een met de Supabase-migraties
 * 0015 t/m 0018. Handgeschreven in plaats van gegenereerd, zodat renderer en
 * panel dezelfde vorm delen zonder extra tooling.
 */

export type PlanSlug = 'start' | 'groei' | 'pro'

export type SiteStatus = 'concept' | 'wacht_op_domein' | 'live' | 'gepauzeerd' | 'gearchiveerd'

/**
 * Waar de content van een site vandaan komt. 'sanity' staat er alleen nog voor
 * bestaande rijen: sinds ronde 2 draait de editor op onze eigen database, omdat
 * Sanity per gebruiker rekent en de assistent een schema nodig heeft dat wij
 * bezitten. Zie migratie 0018.
 */
export type ContentSource = 'supabase' | 'sanity' | 'custom'

/** Wie een publicatie heeft gedaan. Staat bij elke revisie. */
export type RevisionSource = 'klant' | 'ai' | 'admin' | 'systeem'

/** De rollen in een gesprek met de assistent, gelijk aan de Claude-API. */
export type AiMessageRole = 'user' | 'assistant' | 'tool' | 'system'

export type SubscriptionStatus =
  | 'concept'
  | 'wacht_op_betaling'
  | 'actief'
  | 'betaling_mislukt'
  | 'gepauzeerd'
  | 'opgezegd'
  | 'beeindigd'

export type TemplateStatus = 'concept' | 'beschikbaar' | 'gearchiveerd'

export type ChangeRequestStatus = 'nieuw' | 'in_behandeling' | 'afgerond' | 'afgewezen'

export type VercelDomainStatus = 'niet_gekoppeld' | 'toegevoegd' | 'geverifieerd' | 'fout'

export type SslStatus = 'onbekend' | 'wachtend' | 'actief' | 'fout'

export interface Plan {
  id: string
  created_at: string
  slug: PlanSlug
  name: string
  tagline: string | null
  price_monthly: number
  price_from: boolean
  currency: string
  features: string[]
  max_pages: number | null
  editor_enabled: boolean
  /** Sinds ronde 2 nul voor elk plan: wat wij uitvoeren is meerwerk. */
  included_change_requests: number
  /** Inbegrepen minuten assistent per maand. Start 0, Groei 60, Pro 180. */
  ai_minutes_monthly: number
  mollie_price_ref: string | null
  sort_order: number
  active: boolean
}

export interface Template {
  id: string
  created_at: string
  slug: string
  name: string
  description: string | null
  preview_image: string | null
  thumbnail: string | null
  demo_url: string | null
  plan_slugs: PlanSlug[]
  config_schema: Record<string, unknown>
  max_pages: number
  status: TemplateStatus
  sort_order: number
}

export interface Customer {
  id: string
  created_at: string
  company_name: string | null
  contact_name: string | null
  email: string | null
  phone: string | null
  address: string | null
  kvk: string | null
  vat: string | null
  notes: string | null
  auth_user_id: string | null
  mollie_customer_id: string | null
}

export interface Subscription {
  id: string
  created_at: string
  customer_id: string
  plan_id: string | null
  status: SubscriptionStatus
  amount: number
  billing_interval: string
  mollie_customer_id: string | null
  mollie_subscription_id: string | null
  mollie_mandate_id: string | null
  started_at: string | null
  next_payment_date: string | null
  current_period_end: string | null
  cancel_at_period_end: boolean
  canceled_at: string | null
  ended_at: string | null
  failed_payments: number
  notes: string | null
}

export interface Site {
  id: string
  created_at: string
  customer_id: string
  subscription_id: string | null
  template_id: string | null
  tier: PlanSlug
  name: string
  primary_domain: string | null
  status: SiteStatus
  content_source: ContentSource
  sanity_project_ref: string | null
  sanity_dataset: string | null
  vercel_project_ref: string | null
  published_at: string | null
  notes: string | null
}

/**
 * De rij in web_site_content. Niet te verwarren met SiteContent uit
 * ./content: dat is de vorm van de JSON die in data en draft zit.
 */
export interface SiteContentRow {
  id: string
  site_id: string
  locale: string
  /** De gepubliceerde content. Alleen dit rendert de renderer. */
  data: Record<string, unknown>
  /** Het concept waarin klant, assistent en admin werken. Null = niets open. */
  draft: Record<string, unknown> | null
  draft_updated_at: string | null
  version: number
  published_at: string | null
  published_by: string | null
  updated_at: string
  updated_by: string | null
}

/** Een gepubliceerde versie, bewaard zodat elke wijziging terug te draaien is. */
export interface ContentRevision {
  id: string
  created_at: string
  site_id: string
  locale: string
  version: number
  data: Record<string, unknown>
  source: RevisionSource
  /** Bij een AI-revisie: wat de klant had gevraagd. */
  summary: string | null
  created_by: string | null
}

/** Een gesprek van de klant met de assistent. */
export interface AiThread {
  id: string
  created_at: string
  updated_at: string
  site_id: string
  title: string | null
  archived: boolean
}

/** Een beurt in dat gesprek, met het verbruik van die beurt. */
export interface AiMessage {
  id: string
  created_at: string
  thread_id: string
  role: AiMessageRole
  content: unknown
  tokens_in: number
  tokens_out: number
  tokens_cached: number
  cost_eur: number
  model: string | null
  /** Gevuld als deze beurt tot een publicatie leidde. */
  revision_id: string | null
}

/**
 * De meter: een rij per site per maand. De klant ziet minuten, wij zien tokens
 * en euro's. Alleen de server schrijft hier, met de service-role.
 */
export interface AiUsage {
  id: string
  site_id: string
  /** Eerste dag van de periode, gelijk aan de incassodatum. */
  period_start: string
  minutes_included: number
  minutes_extra: number
  tokens_in: number
  tokens_out: number
  tokens_cached: number
  messages: number
  cost_eur: number
  blocked: boolean
  updated_at: string
}

/** Een uur assistent is 500.000 tokens, dus dit is de omrekening naar minuten. */
export const AI_TOKENS_PER_MINUTE = Math.floor(500_000 / 60)

/** Hoeveel minuten deze site nog heeft. Nooit negatief. */
export function aiMinutesLeft(usage: Pick<AiUsage, 'minutes_included' | 'minutes_extra' | 'tokens_in' | 'tokens_out'>): number {
  const budget = usage.minutes_included + usage.minutes_extra
  const used = Math.floor((usage.tokens_in + usage.tokens_out) / AI_TOKENS_PER_MINUTE)
  return Math.max(0, budget - used)
}

export interface Domain {
  id: string
  created_at: string
  site_id: string
  name: string
  is_primary: boolean
  vercel_status: VercelDomainStatus
  dns_verified: boolean
  ssl_status: SslStatus
  dns_instructions: DnsRecord[]
  last_checked_at: string | null
  error_message: string | null
}

export interface DnsRecord {
  type: 'A' | 'CNAME' | 'TXT'
  name: string
  value: string
  ttl?: number
}

export interface ChangeRequest {
  id: string
  created_at: string
  site_id: string
  customer_id: string
  description: string
  status: ChangeRequestStatus
  period: string
  included: boolean
  /** Sinds ronde 2 standaard waar: de klant bewerkt zelf, dus dit is meerwerk. */
  billable: boolean
  quoted_eur: number | null
  extra_cost: number | null
  handled_at: string | null
  handled_by: string | null
  admin_notes: string | null
}

/** Wat public.get_site_by_domain(host) teruggeeft: alleen renderbare velden. */
export interface SiteByDomain {
  site_id: string
  tier: PlanSlug
  template_slug: string | null
  content_source: ContentSource
  sanity_project_ref: string | null
  sanity_dataset: string | null
  primary_domain: string | null
  content: Record<string, unknown>
}

/** Rol uit public.profiles: bepaalt of iemand in het admin of in de klantomgeving hoort. */
export type ProfileRole = 'admin' | 'klant'

export interface Profile {
  id: string
  email: string | null
  full_name: string | null
  role: ProfileRole
  created_at: string
}
