'use server'

import { revalidatePath } from 'next/cache'

import { createClient } from '@/lib/supabase/server'

/**
 * Wat je met een aanvraag doet: status wijzigen, of hem omzetten naar een klant
 * met een website.
 */

export interface Uitkomst {
  ok: boolean
  bericht?: string
  siteId?: string
}

export async function statusZetten(leadId: string, status: string): Promise<Uitkomst> {
  const supabase = await createClient()
  const { error } = await supabase.from('leads').update({ status }).eq('id', leadId)
  if (error) return { ok: false, bericht: error.message }

  revalidatePath('/admin/leads')
  revalidatePath(`/admin/leads/${leadId}`)
  return { ok: true, bericht: 'Status bijgewerkt' }
}

/**
 * Een aanvraag omzetten naar een klant met een site.
 *
 * Dit is de handeling waar het hele platform om draait, dus hij doet alles in
 * een keer: klant aanmaken (of hergebruiken op e-mailadres), site aanmaken met
 * het gekozen template, en de content vullen met de startcontent van dat
 * template. Die laatste stap is het verschil tussen "de klant kan beginnen" en
 * "iemand moet eerst een middag teksten verzinnen".
 *
 * De site komt op status concept te staan, niet live. Live gaat hij pas als het
 * domein werkt en de teksten kloppen.
 */
export async function klantAannemen(
  leadId: string,
  templateId: string,
  tier: 'start' | 'groei' | 'pro',
): Promise<Uitkomst> {
  const supabase = await createClient()

  const { data: lead, error: leadFout } = await supabase
    .from('leads')
    .select('id, name, email, phone, company, desired_domain, customer_id')
    .eq('id', leadId)
    .maybeSingle<{
      id: string
      name: string | null
      email: string | null
      phone: string | null
      company: string | null
      desired_domain: string | null
      customer_id: string | null
    }>()

  if (leadFout || !lead) return { ok: false, bericht: 'Aanvraag niet gevonden.' }

  // Klant: hergebruiken als hij er al is, anders aanmaken. Twee keer dezelfde
  // klant in het boek is later altijd meer werk dan het nu voorkomen.
  let customerId = lead.customer_id
  if (!customerId && lead.email) {
    const { data: bestaand } = await supabase
      .from('customers')
      .select('id')
      .eq('email', lead.email)
      .maybeSingle<{ id: string }>()
    customerId = bestaand?.id ?? null
  }

  if (!customerId) {
    const { data: nieuw, error } = await supabase
      .from('customers')
      .insert({
        company_name: lead.company ?? lead.name,
        contact_name: lead.name,
        email: lead.email,
        phone: lead.phone,
      })
      .select('id')
      .single<{ id: string }>()
    if (error || !nieuw) return { ok: false, bericht: `Klant aanmaken mislukt: ${error?.message}` }
    customerId = nieuw.id
  }

  // Template met zijn startcontent.
  const { data: template } = await supabase
    .from('web_templates')
    .select('id, name, starter_content')
    .eq('id', templateId)
    .maybeSingle<{ id: string; name: string; starter_content: unknown }>()

  const { data: site, error: siteFout } = await supabase
    .from('web_sites')
    .insert({
      customer_id: customerId,
      template_id: templateId,
      tier,
      name: lead.company ?? lead.name ?? 'Nieuwe website',
      primary_domain: lead.desired_domain?.trim() || null,
      status: 'concept',
      content_source: 'supabase',
    })
    .select('id')
    .single<{ id: string }>()

  if (siteFout || !site) return { ok: false, bericht: `Site aanmaken mislukt: ${siteFout?.message}` }

  // Startcontent als concept, zodat er meteen iets te bewerken en te bekijken is.
  if (template?.starter_content) {
    await supabase.from('web_site_content').insert({
      site_id: site.id,
      locale: 'nl',
      data: {},
      draft: template.starter_content,
    })
  }

  await supabase
    .from('leads')
    .update({ status: 'in_behandeling', customer_id: customerId })
    .eq('id', leadId)

  revalidatePath('/admin/leads')
  revalidatePath('/admin/sites')
  return { ok: true, bericht: 'Klant en site aangemaakt', siteId: site.id }
}
