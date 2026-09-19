import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { isRenderableContent, type SiteContent } from '@minterest/websites-shared'

import { TEMPLATE_BY_SLUG } from '@/templates'
import { getSupabase } from '@/lib/supabase'
import { isSupabaseConfigured } from '@/lib/env'

/**
 * Het concept bekijken voordat het online staat.
 *
 * De klant klikt in de editor op "bekijk voorbeeld"; het panel vraagt daar een
 * kortlopend token voor aan en stuurt hem hierheen. De renderer wisselt dat
 * token in voor de conceptcontent en toont die met het echte template, zodat de
 * klant ziet wat hij publiceert en niet een benadering ervan.
 *
 * Nooit indexeerbaar: dit is een concept, en de link verloopt vanzelf.
 */
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Voorbeeld',
  robots: { index: false, follow: false, nocache: true },
}

interface DraftRow {
  site_id: string
  template_slug: string | null
  site_name: string | null
  content: SiteContent
  is_draft: boolean
}

export default async function VoorbeeldPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!isSupabaseConfigured) notFound()

  const { data, error } = await getSupabase()
    .rpc('get_site_draft_by_token', { p_token: token })
    .maybeSingle<DraftRow>()

  if (error || !data) notFound()

  const template = data.template_slug ? TEMPLATE_BY_SLUG[data.template_slug] : undefined
  if (!template || !isRenderableContent(data.content)) notFound()

  const { Component, fonts } = template
  const fontHref = `https://fonts.googleapis.com/css2?${fonts
    .map((f) => `family=${f}`)
    .join('&')}&display=swap`

  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      <link rel="stylesheet" href={fontHref} />

      {/*
        Een duidelijke band, want een voorbeeld dat er precies zo uitziet als de
        echte site is verwarrend. Zo weet de klant altijd waar hij kijkt.
      */}
      <div className="sticky top-0 z-50 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-[#0A1512] px-4 py-2 text-center text-[13px] text-[#F4F4F4]">
        <strong className="font-semibold text-[#90EE90]">Voorbeeld</strong>
        <span className="text-[#F4F4F4]/70">
          {data.is_draft
            ? 'Dit zijn je wijzigingen. Ze staan nog niet online.'
            : 'Dit is je site zoals hij nu online staat.'}
        </span>
      </div>

      <Component content={data.content} />
    </>
  )
}
