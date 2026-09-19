'use server'

import { revalidatePath } from 'next/cache'

import { createClient } from '@/lib/supabase/server'

/**
 * Wat een admin met de meter kan. Minuten bijschrijven is bewust admin-werk:
 * daar zit het geld in. De klantsessie kan alleen verbruiken, nooit bijvullen.
 */

export interface Uitkomst {
  ok: boolean
  bericht?: string
}

export async function minutenBijschrijven(
  siteId: string,
  periode: string,
  minuten: number,
): Promise<Uitkomst> {
  const supabase = await createClient()

  const { data: rij } = await supabase
    .from('web_ai_usage')
    .select('minutes_extra')
    .eq('site_id', siteId)
    .eq('period_start', periode)
    .maybeSingle<{ minutes_extra: number }>()

  const { error } = await supabase
    .from('web_ai_usage')
    .update({ minutes_extra: Math.max(0, (rij?.minutes_extra ?? 0) + minuten) })
    .eq('site_id', siteId)
    .eq('period_start', periode)

  if (error) return { ok: false, bericht: error.message }

  revalidatePath('/admin/assistent')
  return { ok: true, bericht: `${minuten} minuten bijgeschreven` }
}

export async function blokkeren(
  siteId: string,
  periode: string,
  aan: boolean,
): Promise<Uitkomst> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('web_ai_usage')
    .update({ blocked: aan })
    .eq('site_id', siteId)
    .eq('period_start', periode)

  if (error) return { ok: false, bericht: error.message }

  revalidatePath('/admin/assistent')
  return { ok: true, bericht: aan ? 'Assistent geblokkeerd' : 'Assistent weer vrijgegeven' }
}
