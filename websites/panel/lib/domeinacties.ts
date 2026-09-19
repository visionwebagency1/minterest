'use server'

import { revalidatePath } from 'next/cache'

import { createClient } from './supabase/server'
import { domeinenVanSite, naarRij } from './domeinen'
import { domeinStatus, domeinToevoegen, isVercelConfigured, normaliseer } from './vercel'

/**
 * De handelingen rond een domein. Gedeeld door het admin en de klantomgeving:
 * de klant mag zijn eigen domein controleren, de admin mag het ook koppelen.
 *
 * RLS bepaalt wie waarbij mag. Deze acties hoeven dat niet te herhalen, ze
 * hoeven alleen leesbare fouten terug te geven.
 */

export interface DomeinUitkomst {
  ok: boolean
  bericht?: string
}

/** Koppelt een domein aan het renderer-project en bewaart de stand. */
export async function domeinKoppelen(siteId: string, domein: string): Promise<DomeinUitkomst> {
  const naam = normaliseer(domein)
  if (!naam || !naam.includes('.')) return { ok: false, bericht: 'Vul een geldig domein in.' }
  if (!isVercelConfigured) return { ok: false, bericht: 'Vercel is nog niet ingesteld.' }

  const supabase = await createClient()
  const status = await domeinToevoegen(naam)

  const bestaand = (await domeinenVanSite(siteId)).find((d) => d.name === naam)

  if (bestaand) {
    await supabase.from('web_domains').update(naarRij(status)).eq('id', bestaand.id)
  } else {
    const { error } = await supabase.from('web_domains').insert({
      site_id: siteId,
      name: naam,
      is_primary: true,
      ...naarRij(status),
    })
    if (error) return { ok: false, bericht: `Opslaan mislukt: ${error.message}` }
  }

  // De renderer zoekt op primary_domain, dus die moet meelopen.
  await supabase.from('web_sites').update({ primary_domain: naam }).eq('id', siteId)

  revalidatePath('/klant/domein')
  revalidatePath(`/admin/sites/${siteId}`)

  return {
    ok: !status.fout,
    bericht: status.fout ?? 'Domein gekoppeld. Nu de DNS nog.',
  }
}

/** Kijkt opnieuw bij Vercel hoe het ervoor staat. */
export async function domeinControleren(domeinId: string): Promise<DomeinUitkomst> {
  const supabase = await createClient()

  const { data: rij } = await supabase
    .from('web_domains')
    .select('id, site_id, name')
    .eq('id', domeinId)
    .maybeSingle<{ id: string; site_id: string; name: string }>()

  if (!rij) return { ok: false, bericht: 'Domein niet gevonden.' }
  if (!isVercelConfigured) return { ok: false, bericht: 'Vercel is nog niet ingesteld.' }

  const status = await domeinStatus(rij.name)
  await supabase.from('web_domains').update(naarRij(status)).eq('id', rij.id)

  revalidatePath('/klant/domein')
  revalidatePath(`/admin/sites/${rij.site_id}`)

  if (status.fout) return { ok: false, bericht: status.fout }
  if (!status.dnsGoed) {
    return {
      ok: true,
      bericht:
        'De DNS wijst nog niet hierheen. Dat kan tot 24 uur duren nadat je het hebt aangepast.',
    }
  }
  if (!status.geverifieerd) return { ok: true, bericht: 'Bijna klaar, we wachten op de verificatie.' }
  return { ok: true, bericht: 'Je domein werkt.' }
}
