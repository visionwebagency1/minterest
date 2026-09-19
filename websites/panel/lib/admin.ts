import { createClient } from './supabase/server'

/**
 * De gegevens van het admin.
 *
 * Een admin mag alles, maar dat is niet omdat deze functies het toestaan: het
 * staat in de RLS-policies, via public.is_admin(). Hier wordt alleen opgehaald
 * en geteld.
 */

export interface DashboardCijfers {
  sitesLive: number
  sitesTotaal: number
  leadsNieuw: number
  abonnementenActief: number
  mrr: number
  aanvragenOpen: number
  conceptenOpen: number
}

export async function dashboard(): Promise<DashboardCijfers> {
  const supabase = await createClient()

  const alleen = { count: 'exact' as const, head: true }

  const [sitesLive, sitesTotaal, leadsNieuw, aanvragenOpen] = await Promise.all([
    supabase.from('web_sites').select('*', alleen).eq('status', 'live'),
    supabase.from('web_sites').select('*', alleen),
    supabase.from('leads').select('*', alleen).eq('status', 'nieuw'),
    supabase
      .from('web_change_requests')
      .select('*', alleen)
      .in('status', ['nieuw', 'in_behandeling']),
  ])

  // MRR uit de lopende abonnementen, niet uit de plannen: een klant kan een
  // afwijkend bedrag hebben en dat telt mee voor wat er echt binnenkomt.
  const { data: abonnementen } = await supabase
    .from('web_subscriptions')
    .select('amount')
    .eq('status', 'actief')

  const bedragen = (abonnementen as { amount: number }[] | null) ?? []

  // Openstaande concepten: klanten die iets klaar hebben staan maar het niet
  // online zetten. Vaak twijfel, en dan is een belletje meer waard dan een mail.
  const { count: concepten } = await supabase
    .from('web_site_content')
    .select('*', { count: 'exact', head: true })
    .not('draft', 'is', null)

  return {
    sitesLive: sitesLive.count ?? 0,
    sitesTotaal: sitesTotaal.count ?? 0,
    leadsNieuw: leadsNieuw.count ?? 0,
    aanvragenOpen: aanvragenOpen.count ?? 0,
    abonnementenActief: bedragen.length,
    mrr: bedragen.reduce((som, r) => som + Number(r.amount ?? 0), 0),
    conceptenOpen: concepten ?? 0,
  }
}

export interface LeadRij {
  id: string
  created_at: string
  status: string
  source: string
  name: string | null
  email: string | null
  phone: string | null
  company: string | null
  message: string | null
  desired_domain: string | null
  customer_id: string | null
  plan_id: string | null
  template_id: string | null
}

export async function leads(alles = false): Promise<LeadRij[]> {
  const supabase = await createClient()
  let query = supabase
    .from('leads')
    .select(
      'id, created_at, status, source, name, email, phone, company, message, desired_domain, customer_id, plan_id, template_id',
    )
    .order('created_at', { ascending: false })
    .limit(100)

  if (!alles) query = query.neq('status', 'afgehandeld')

  const { data } = await query
  return (data as LeadRij[] | null) ?? []
}

export async function lead(id: string): Promise<LeadRij | null> {
  const supabase = await createClient()
  const { data } = await supabase
    .from('leads')
    .select(
      'id, created_at, status, source, name, email, phone, company, message, desired_domain, customer_id, plan_id, template_id',
    )
    .eq('id', id)
    .maybeSingle<LeadRij>()
  return data
}

export interface SiteRij {
  id: string
  created_at: string
  name: string
  tier: string
  status: string
  primary_domain: string | null
  customer_id: string
  template_id: string | null
  customers: { company_name: string | null; contact_name: string | null } | null
  web_templates: { slug: string; name: string } | null
}

export async function sites(): Promise<SiteRij[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from('web_sites')
    .select(
      'id, created_at, name, tier, status, primary_domain, customer_id, template_id, customers(company_name, contact_name), web_templates(slug, name)',
    )
    .order('created_at', { ascending: false })
  return (data as unknown as SiteRij[] | null) ?? []
}

export async function site(id: string): Promise<SiteRij | null> {
  const supabase = await createClient()
  const { data } = await supabase
    .from('web_sites')
    .select(
      'id, created_at, name, tier, status, primary_domain, customer_id, template_id, customers(company_name, contact_name), web_templates(slug, name)',
    )
    .eq('id', id)
    .maybeSingle()
  return (data as unknown as SiteRij | null) ?? null
}

export interface TemplateRij {
  id: string
  slug: string
  name: string
  status: string
  plan_slugs: string[]
}

export async function templates(): Promise<TemplateRij[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from('web_templates')
    .select('id, slug, name, status, plan_slugs')
    .order('sort_order')
  return (data as TemplateRij[] | null) ?? []
}

export interface PlanRij {
  id: string
  slug: string
  name: string
  price_monthly: number
}

export async function plannen(): Promise<PlanRij[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from('web_plans')
    .select('id, slug, name, price_monthly')
    .eq('active', true)
    .order('sort_order')
  return (data as PlanRij[] | null) ?? []
}
