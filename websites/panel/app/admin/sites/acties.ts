'use server'

import { revalidatePath } from 'next/cache'

import { createClient } from '@/lib/supabase/server'

/** Wat je aan een site kunt veranderen zonder in de database te duiken. */

export interface Uitkomst {
  ok: boolean
  bericht?: string
}

export async function siteBijwerken(
  siteId: string,
  velden: { name?: string; primary_domain?: string | null; template_id?: string; status?: string },
): Promise<Uitkomst> {
  const supabase = await createClient()

  const schoon = {
    ...velden,
    primary_domain: velden.primary_domain?.trim().toLowerCase().replace(/^www\./, '') || null,
  }

  const { error } = await supabase.from('web_sites').update(schoon).eq('id', siteId)
  if (error) return { ok: false, bericht: error.message }

  revalidatePath('/admin/sites')
  revalidatePath(`/admin/sites/${siteId}`)
  return { ok: true, bericht: 'Opgeslagen' }
}

/**
 * Een site live zetten. Niet zomaar een statusveld: er wordt eerst gekeken of er
 * daadwerkelijk gepubliceerde content is. Een live site zonder content geeft de
 * bezoeker de pagina "bijna klaar", en dat op een domein dat de klant al aan
 * iedereen heeft doorgegeven.
 */
export async function siteLive(siteId: string): Promise<Uitkomst> {
  const supabase = await createClient()

  const { data: site } = await supabase
    .from('web_sites')
    .select('primary_domain, template_id')
    .eq('id', siteId)
    .maybeSingle<{ primary_domain: string | null; template_id: string | null }>()

  if (!site?.primary_domain) return { ok: false, bericht: 'Zet eerst een domein op deze site.' }
  if (!site.template_id) return { ok: false, bericht: 'Kies eerst een template.' }

  const { data: content } = await supabase
    .from('web_site_content')
    .select('data')
    .eq('site_id', siteId)
    .eq('locale', 'nl')
    .maybeSingle<{ data: Record<string, unknown> | null }>()

  if (!content?.data || Object.keys(content.data).length === 0) {
    return {
      ok: false,
      bericht: 'Er is nog niets gepubliceerd. Zet de content eerst online in de editor.',
    }
  }

  // Het domein moet echt werken. Een live site op een adres dat nergens heen
  // wijst, is voor de klant niet te onderscheiden van een kapotte site.
  const { data: domein } = await supabase
    .from('web_domains')
    .select('dns_verified, vercel_status')
    .eq('site_id', siteId)
    .eq('name', site.primary_domain)
    .maybeSingle<{ dns_verified: boolean; vercel_status: string }>()

  if (!domein?.dns_verified || domein.vercel_status !== 'geverifieerd') {
    return {
      ok: false,
      bericht:
        'Het domein wijst nog niet naar ons. Controleer het in het domeinblok hieronder en probeer daarna opnieuw.',
    }
  }

  const { error } = await supabase
    .from('web_sites')
    .update({ status: 'live', published_at: new Date().toISOString() })
    .eq('id', siteId)

  if (error) return { ok: false, bericht: error.message }

  revalidatePath(`/admin/sites/${siteId}`)
  return { ok: true, bericht: 'De site staat live' }
}
