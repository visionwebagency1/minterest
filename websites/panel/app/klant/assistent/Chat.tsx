'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'

import { vraagAssistent, type AssistentAntwoord } from './acties'
import type { Wijziging } from '@/lib/assistent/gereedschap'

/**
 * De assistent, zoals de klant hem ziet.
 *
 * Geen chatvenster dat doet alsof het een mens is. Een invoerveld, een antwoord,
 * en een lijstje van wat er precies is veranderd, oud naast nieuw. Dat laatste
 * is het belangrijkste onderdeel van dit scherm: de klant moet kunnen zien wat
 * er met zijn website gebeurt, niet erop hoeven vertrouwen.
 */

interface Beurt {
  vraag: string
  antwoord: string
  wijzigingen: Wijziging[]
}

const VOORBEELDEN = [
  'Zet mijn openingstijden op zaterdag op 9 tot 15 uur',
  'Voeg een dienst toe: gordijnreiniging, vanaf 45 euro',
  'Maak de tekst bovenaan wat korter en persoonlijker',
]

export function Chat({
  siteId,
  minutenOver,
  minutenTotaal,
  heeftAssistent,
  startThread,
}: {
  siteId: string
  minutenOver: number
  minutenTotaal: number
  heeftAssistent: boolean
  startThread: string | null
}) {
  const [thread, setThread] = useState(startThread)
  const [invoer, setInvoer] = useState('')
  const [beurten, setBeurten] = useState<Beurt[]>([])
  const [over, setOver] = useState(minutenOver)
  const [fout, setFout] = useState<string | null>(null)
  const [bezig, start] = useTransition()

  function verstuur(tekst: string) {
    const vraag = tekst.trim()
    if (!vraag || bezig) return
    setFout(null)
    setInvoer('')

    start(async () => {
      const uit: AssistentAntwoord = await vraagAssistent(siteId, thread, vraag)
      if (uit.threadId) setThread(uit.threadId)
      if (typeof uit.minutenOver === 'number') setOver(uit.minutenOver)

      if (!uit.ok) {
        setFout(uit.bericht ?? 'Er ging iets mis.')
        setInvoer(vraag)
        return
      }

      setBeurten((eerder) => [
        ...eerder,
        { vraag, antwoord: uit.antwoord ?? '', wijzigingen: uit.wijzigingen ?? [] },
      ])
    })
  }

  if (!heeftAssistent) {
    return (
      <section className="rounded-2xl border border-emerald-deep/10 bg-white p-6 shadow-[0_12px_40px_rgba(1,63,64,0.05)]">
        <h1 className="text-xl font-semibold">De assistent zit bij Groei en Pro</h1>
        <p className="mt-2 max-w-prose font-sans text-sm text-near-black/65">
          Met de assistent vertel je in gewone taal wat er moet veranderen en zet hij het
          voor je klaar. Bij Groei zit er een uur per maand bij, bij Pro drie uur.
        </p>
        <p className="mt-2 max-w-prose font-sans text-sm text-near-black/65">
          Je kunt je website nu al onbeperkt zelf aanpassen in de editor.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link
            href="/klant/website"
            className="rounded-xl bg-emerald px-4 py-2 font-sans text-sm font-semibold text-cream transition hover:bg-emerald-deep"
          >
            Naar de editor
          </Link>
          <Link
            href="/klant"
            className="rounded-xl border border-emerald-deep/15 px-4 py-2 font-sans text-sm font-medium transition hover:border-emerald"
          >
            Bekijk de plannen
          </Link>
        </div>
      </section>
    )
  }

  const leeg = over <= 0
  const deel = minutenTotaal > 0 ? Math.max(0, Math.min(1, over / minutenTotaal)) : 0

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="font-sans text-xs font-semibold uppercase tracking-[0.22em] text-emerald">
            Assistent
          </span>
          <h1 className="mt-1.5 text-2xl font-semibold md:text-3xl">Wat wil je aanpassen?</h1>
        </div>

        <div className="min-w-[12rem]">
          <div className="flex items-baseline justify-between gap-3 font-sans text-sm">
            <span className="text-near-black/55">Deze maand nog</span>
            <span className="font-semibold tabular-nums">{over} min</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-emerald-deep/10">
            <div
              className="h-full rounded-full bg-emerald transition-[width] duration-500"
              style={{ width: `${deel * 100}%` }}
            />
          </div>
        </div>
      </div>

      {beurten.length === 0 && (
        <section className="rounded-2xl border border-emerald-deep/10 bg-white p-6 shadow-[0_12px_40px_rgba(1,63,64,0.05)]">
          <p className="max-w-prose font-sans text-sm text-near-black/65">
            Vertel gewoon wat er anders moet, zoals je het tegen ons zou zeggen. Ik zet het
            klaar als concept. Je ziet daarna precies wat er verandert en zet het zelf
            online, dus er gaat niets buiten je om.
          </p>
          <div className="mt-4 grid gap-2">
            {VOORBEELDEN.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => verstuur(v)}
                disabled={bezig || leeg}
                className="rounded-xl border border-emerald-deep/10 px-4 py-2.5 text-left font-sans text-sm text-near-black/75 transition hover:border-emerald hover:bg-emerald/5 disabled:opacity-40"
              >
                {v}
              </button>
            ))}
          </div>
        </section>
      )}

      {beurten.map((b, i) => (
        <div key={i} className="grid gap-3">
          <p className="ml-auto max-w-[85%] rounded-2xl bg-emerald px-4 py-2.5 font-sans text-sm text-cream">
            {b.vraag}
          </p>

          <section className="rounded-2xl border border-emerald-deep/10 bg-white p-5 shadow-[0_12px_40px_rgba(1,63,64,0.05)]">
            <p className="whitespace-pre-line font-sans text-sm leading-relaxed text-near-black/80">
              {b.antwoord}
            </p>

            {b.wijzigingen.length > 0 && (
              <div className="mt-4 grid gap-2 border-t border-emerald-deep/10 pt-4">
                <span className="font-sans text-xs font-semibold uppercase tracking-wider text-near-black/45">
                  Wat er verandert
                </span>
                {b.wijzigingen.map((w, j) => (
                  <div key={j} className="grid gap-1 rounded-xl bg-cream/50 px-3.5 py-2.5">
                    {w.oud && (
                      <span className="font-sans text-sm text-near-black/40 line-through">
                        {w.oud}
                      </span>
                    )}
                    <span className="font-sans text-sm text-near-black/85">{w.nieuw}</span>
                  </div>
                ))}
                <Link
                  href="/klant/website"
                  className="mt-1 font-sans text-sm font-semibold text-emerald hover:underline"
                >
                  Bekijk het en zet het online
                </Link>
              </div>
            )}
          </section>
        </div>
      ))}

      {bezig && (
        <p className="font-sans text-sm text-near-black/50">De assistent is bezig...</p>
      )}

      {fout && (
        <p className="rounded-xl bg-amber-500/10 px-4 py-3 font-sans text-sm text-amber-800">
          {fout}
        </p>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault()
          verstuur(invoer)
        }}
        className="sticky bottom-0 grid gap-2 bg-cream/90 py-3 backdrop-blur"
      >
        <div className="flex items-end gap-2">
          <textarea
            value={invoer}
            onChange={(e) => setInvoer(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                verstuur(invoer)
              }
            }}
            rows={2}
            disabled={bezig || leeg}
            placeholder={
              leeg ? 'Je tijd voor deze maand is op.' : 'Bijvoorbeeld: zet mijn telefoonnummer erbij'
            }
            className="min-h-[3.25rem] flex-1 resize-none rounded-xl border border-emerald-deep/15 bg-white px-4 py-3 font-sans text-sm outline-none transition-colors placeholder:text-near-black/35 focus:border-emerald disabled:bg-emerald-deep/5"
          />
          <button
            type="submit"
            disabled={bezig || leeg || !invoer.trim()}
            className="rounded-xl bg-emerald px-5 py-3 font-sans text-sm font-semibold text-cream transition hover:bg-emerald-deep disabled:opacity-40"
          >
            Stuur
          </button>
        </div>
        {leeg && (
          <p className="font-sans text-xs text-near-black/55">
            Je kunt een uur bijkopen, of je website{' '}
            <Link href="/klant/website" className="font-semibold text-emerald hover:underline">
              zelf aanpassen in de editor
            </Link>
            . Dat blijft altijd onbeperkt.
          </p>
        )}
      </form>
    </div>
  )
}
