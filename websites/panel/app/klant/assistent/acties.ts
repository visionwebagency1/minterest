'use server'

import { revalidatePath } from 'next/cache'
import type Anthropic from '@anthropic-ai/sdk'
import type { SiteContent } from '@minterest/websites-shared'

import { createClient } from '@/lib/supabase/server'
import { loadOwnSite, workingContent } from '@/lib/site'
import { voerBeurtUit } from '@/lib/assistent/gesprek'
import { minutenVerbruikt } from '@/lib/assistent/model'
import type { Wijziging } from '@/lib/assistent/gereedschap'

/**
 * Een vraag aan de assistent.
 *
 * De volgorde is hier het hele verhaal:
 *
 * 1. Eerst de meter, dan pas de API. De controle staat server-side en vooraf.
 *    Een meter die je pas achteraf bijwerkt, of die in de interface staat, is
 *    geen meter.
 * 2. De assistent werkt op een kopie en schrijft niets zelf weg.
 * 3. Pas als alles gevalideerd is, gaat het resultaat naar het concept. Nooit
 *    naar de live site: die verandert alleen als de klant op "zet online" klikt.
 * 4. Daarna pas het verbruik bijschrijven, zodat een mislukte beurt geen
 *    minuten kost.
 */

export interface AssistentAntwoord {
  ok: boolean
  bericht?: string
  antwoord?: string
  wijzigingen?: Wijziging[]
  minutenOver?: number
  threadId?: string
}

interface PeriodeRij {
  period_start: string
  minutes_included: number
  minutes_extra: number
  minutes_left: number
  blocked: boolean
}

export async function meterStand(siteId: string): Promise<PeriodeRij | null> {
  const supabase = await createClient()
  const { data } = await supabase
    .rpc('web_ai_periode', { p_site_id: siteId })
    .maybeSingle<PeriodeRij>()
  return data
}

export async function vraagAssistent(
  siteId: string,
  threadId: string | null,
  vraag: string,
): Promise<AssistentAntwoord> {
  const schoon = vraag.trim()
  if (!schoon) return { ok: false, bericht: 'Schrijf eerst wat je wilt aanpassen.' }

  const supabase = await createClient()

  // 1. De meter, voor het geld wordt uitgegeven.
  const periode = await meterStand(siteId)
  if (!periode) return { ok: false, bericht: 'Deze website is niet gevonden.' }
  if (periode.blocked) {
    return { ok: false, bericht: 'De assistent staat tijdelijk uit voor deze website. Neem contact met ons op.' }
  }
  if (periode.minutes_left <= 0) {
    return {
      ok: false,
      minutenOver: 0,
      bericht:
        'Je tijd voor deze maand is op. Je kunt een uur bijkopen, of je website gewoon zelf aanpassen in de editor. Dat blijft altijd onbeperkt.',
    }
  }

  const bundle = await loadOwnSite(siteId)
  const content = bundle ? workingContent(bundle.content) : null
  if (!bundle || !content) return { ok: false, bericht: 'Deze website heeft nog geen inhoud.' }

  // 2. Het gesprek, met de geschiedenis van deze draad.
  let draad = threadId
  if (!draad) {
    const { data, error } = await supabase
      .from('web_ai_threads')
      .insert({ site_id: siteId, title: schoon.slice(0, 80) })
      .select('id')
      .single<{ id: string }>()
    if (error || !data) return { ok: false, bericht: `Gesprek starten mislukt: ${error?.message}` }
    draad = data.id
  }

  const { data: eerdere } = await supabase
    .from('web_ai_messages')
    .select('role, content')
    .eq('thread_id', draad)
    .order('created_at')

  const geschiedenis = ((eerdere as { role: string; content: unknown }[] | null) ?? [])
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .map((m) => ({ role: m.role, content: m.content }) as Anthropic.MessageParam)

  let resultaat
  try {
    resultaat = await voerBeurtUit({
      vraag: schoon,
      content: content as SiteContent,
      geschiedenis,
      bedrijf: bundle.site.name || 'dit bedrijf',
    })
  } catch (err) {
    const bericht = err instanceof Error ? err.message : 'De assistent is nu niet bereikbaar.'
    return { ok: false, bericht, threadId: draad }
  }

  // 3. Het resultaat naar het concept. Alleen als er echt iets veranderd is.
  if (resultaat.wijzigingen.length > 0) {
    const { error } = await supabase
      .from('web_site_content')
      .update({ draft: resultaat.content, draft_updated_at: new Date().toISOString() })
      .eq('site_id', siteId)
      .eq('locale', 'nl')

    if (error) return { ok: false, bericht: `Opslaan mislukt: ${error.message}`, threadId: draad }
  }

  // Het gesprek bewaren: de klant ziet zijn historie, wij lezen in het admin mee.
  await supabase.from('web_ai_messages').insert([
    { thread_id: draad, role: 'user', content: schoon, tokens_in: 0, tokens_out: 0 },
    {
      thread_id: draad,
      role: 'assistant',
      content: resultaat.antwoord,
      tokens_in: resultaat.verbruik.invoer,
      tokens_out: resultaat.verbruik.uitvoer,
      tokens_cached: resultaat.verbruik.cacheGelezen,
      cost_eur: resultaat.kosten,
      model: process.env.ANTHROPIC_MODEL ?? 'claude-opus-5',
    },
  ])

  await supabase.from('web_ai_threads').update({ updated_at: new Date().toISOString() }).eq('id', draad)

  // 4. De meter bijwerken, nu het gelukt is.
  const { data: over } = await supabase.rpc('web_ai_verbruik', {
    p_site_id: siteId,
    p_tokens_in: resultaat.verbruik.invoer,
    p_tokens_out: resultaat.verbruik.uitvoer,
    p_tokens_cached: resultaat.verbruik.cacheGelezen,
    p_cost_eur: resultaat.kosten,
  })

  revalidatePath('/klant/website')
  revalidatePath('/klant/assistent')

  return {
    ok: true,
    antwoord: resultaat.antwoord,
    wijzigingen: resultaat.wijzigingen,
    minutenOver:
      typeof over === 'number' ? over : Math.max(0, periode.minutes_left - minutenVerbruikt(resultaat.verbruik)),
    threadId: draad,
  }
}
