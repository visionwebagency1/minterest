'use client'

import { useMemo, useState, useTransition } from 'react'
import {
  EDITOR_GROUPS,
  contentProblems,
  emptyItem,
  getPath,
  setPath,
  type RepeatDef,
  type SiteContent,
} from '@minterest/websites-shared'

import { Veld } from './Velden'
import {
  conceptOpslaan,
  conceptWeggooien,
  online,
  versieTerugzetten,
  voorbeeldLink,
  type ActionResult,
  type Bron,
} from './acties'

/**
 * De editor.
 *
 * Een formulier over de beschrijving in shared, dus niet een scherm per
 * template. Drie regels bepalen het gedrag:
 *
 * 1. Bewerken raakt alleen het concept. Wat online staat verandert pas als de
 *    klant op "zet online" klikt.
 * 2. Voor publiceren wordt gecontroleerd of de content compleet is, met dezelfde
 *    regels die de renderer gebruikt. Zo kan niemand zijn eigen site stukmaken.
 * 3. Elke publicatie is terug te draaien.
 */

export interface Revisie {
  id: string
  created_at: string
  version: number
  source: 'klant' | 'ai' | 'admin' | 'systeem'
  summary: string | null
}

const BRON_LABEL: Record<Revisie['source'], string> = {
  klant: 'Door jou',
  ai: 'Door de assistent',
  admin: 'Door Minterest',
  systeem: 'Automatisch',
}

function datum(iso: string): string {
  return new Date(iso).toLocaleString('nl-NL', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function Editor({
  siteId,
  siteNaam,
  domein,
  start,
  heeftConcept,
  revisies,
  bron = 'klant',
}: {
  siteId: string
  siteNaam: string
  domein: string | null
  start: SiteContent
  heeftConcept: boolean
  revisies: Revisie[]
  /** Wie er bewerkt. Komt in de geschiedenis te staan. */
  bron?: Bron
}) {
  const [content, setContent] = useState<SiteContent>(start)
  const [groep, setGroep] = useState(EDITOR_GROUPS[0].key)
  const [vies, setVies] = useState(false)
  const [melding, setMelding] = useState<ActionResult | null>(null)
  const [bezig, startTransition] = useTransition()

  const actief = EDITOR_GROUPS.find((g) => g.key === groep) ?? EDITOR_GROUPS[0]
  const problemen = useMemo(() => contentProblems(content), [content])

  function wijzig(path: string, waarde: unknown) {
    setContent((huidig) => setPath(huidig, path, waarde))
    setVies(true)
    setMelding(null)
  }

  function lijst(repeat: RepeatDef): Record<string, unknown>[] {
    const value = getPath(content, repeat.path)
    return Array.isArray(value) ? (value as Record<string, unknown>[]) : []
  }

  function voegToe(repeat: RepeatDef) {
    const huidig = lijst(repeat)
    if (huidig.length >= repeat.max) return
    wijzig(repeat.path, [...huidig, emptyItem(repeat)])
  }

  function verwijder(repeat: RepeatDef, index: number) {
    const huidig = lijst(repeat)
    if (huidig.length <= repeat.min) return
    wijzig(
      repeat.path,
      huidig.filter((_, i) => i !== index),
    )
  }

  function verplaats(repeat: RepeatDef, index: number, richting: -1 | 1) {
    const huidig = [...lijst(repeat)]
    const doel = index + richting
    if (doel < 0 || doel >= huidig.length) return
    ;[huidig[index], huidig[doel]] = [huidig[doel], huidig[index]]
    wijzig(repeat.path, huidig)
  }

  function doe(actie: () => Promise<ActionResult>, naVies?: boolean) {
    startTransition(async () => {
      const resultaat = await actie()
      setMelding(resultaat)
      if (resultaat.ok && naVies !== false) setVies(false)
      if (resultaat.ok && resultaat.url) window.open(resultaat.url, '_blank', 'noopener')
    })
  }

  return (
    <div className="grid gap-6">
      {/* Kop met de knoppen: altijd zichtbaar, ook halverwege een lang formulier. */}
      <header className="sticky top-0 z-20 -mx-6 border-b border-emerald-deep/10 bg-cream/90 px-6 py-4 backdrop-blur md:-mx-10 md:px-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold md:text-2xl">{siteNaam}</h1>
            <p className="font-sans text-xs text-near-black/55">
              {domein ?? 'nog geen domein'}
              {vies ? ' - niet opgeslagen wijzigingen' : heeftConcept ? ' - concept staat klaar' : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={bezig}
              onClick={() => doe(() => conceptOpslaan(siteId, content))}
              className="rounded-xl border border-emerald-deep/15 bg-white px-4 py-2 font-sans text-sm font-medium text-near-black transition hover:border-emerald disabled:opacity-50"
            >
              Opslaan
            </button>
            <button
              type="button"
              disabled={bezig}
              onClick={() => doe(() => voorbeeldLink(siteId, content))}
              className="rounded-xl border border-emerald-deep/15 bg-white px-4 py-2 font-sans text-sm font-medium text-near-black transition hover:border-emerald disabled:opacity-50"
            >
              Bekijk voorbeeld
            </button>
            <button
              type="button"
              disabled={bezig || problemen.length > 0}
              onClick={() => doe(() => online(siteId, content, bron))}
              title={problemen.length > 0 ? 'Er ontbreekt nog iets' : undefined}
              className="rounded-xl bg-emerald px-4 py-2 font-sans text-sm font-semibold text-cream transition hover:bg-emerald-deep disabled:opacity-40"
            >
              Zet online
            </button>
          </div>
        </div>

        {melding && (
          <div
            className={`mt-3 rounded-xl px-4 py-2.5 font-sans text-sm ${
              melding.ok
                ? 'bg-mint/15 text-emerald-deep'
                : 'bg-amber-500/10 text-amber-800'
            }`}
          >
            {melding.message}
            {melding.problems && (
              <ul className="mt-1.5 grid gap-1">
                {melding.problems.map((p) => (
                  <li key={p}>- {p}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {problemen.length > 0 && !melding && (
          <p className="mt-3 rounded-xl bg-amber-500/10 px-4 py-2.5 font-sans text-sm text-amber-800">
            Nog niet compleet: {problemen[0]}
          </p>
        )}
      </header>

      <div className="grid gap-6 lg:grid-cols-[14rem_1fr] lg:items-start">
        {/* Waar op de pagina zit je. */}
        <nav className="grid gap-1 lg:sticky lg:top-32">
          {EDITOR_GROUPS.map((g) => (
            <button
              key={g.key}
              type="button"
              onClick={() => setGroep(g.key)}
              className={`rounded-xl px-3 py-2 text-left font-sans text-sm transition ${
                g.key === groep
                  ? 'bg-emerald text-cream'
                  : 'text-near-black/70 hover:bg-emerald/8 hover:text-near-black'
              }`}
            >
              {g.title}
            </button>
          ))}
        </nav>

        <section className="grid gap-5 rounded-2xl border border-emerald-deep/10 bg-white p-5 shadow-[0_12px_40px_rgba(1,63,64,0.05)] md:p-7">
          <div>
            <h2 className="text-lg font-semibold">{actief.title}</h2>
            <p className="mt-1 font-sans text-sm text-near-black/60">{actief.intro}</p>
          </div>

          <div className="grid gap-5">
            {actief.fields?.map((field) => (
              <Veld
                key={field.path}
                field={field}
                content={content}
                siteId={siteId}
                onChange={wijzig}
              />
            ))}
          </div>

          {actief.repeats?.map((repeat) => {
            const items = lijst(repeat)
            return (
              <div key={repeat.path} className="grid gap-3 border-t border-emerald-deep/10 pt-5">
                <div>
                  <h3 className="font-semibold">{repeat.label}</h3>
                  {repeat.help && (
                    <p className="mt-1 font-sans text-sm text-near-black/60">{repeat.help}</p>
                  )}
                </div>

                {items.map((item, i) => (
                  <div
                    key={`${repeat.path}-${i}`}
                    className="grid gap-4 rounded-xl border border-emerald-deep/10 bg-cream/40 p-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-sans text-sm font-semibold text-near-black/80">
                        {String(item[repeat.titleField] || `${repeat.singular} ${i + 1}`)}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => verplaats(repeat, i, -1)}
                          disabled={i === 0}
                          aria-label="Naar boven"
                          className="rounded-lg px-2 py-1 font-sans text-xs text-near-black/55 transition hover:bg-white disabled:opacity-25"
                        >
                          omhoog
                        </button>
                        <button
                          type="button"
                          onClick={() => verplaats(repeat, i, 1)}
                          disabled={i === items.length - 1}
                          aria-label="Naar beneden"
                          className="rounded-lg px-2 py-1 font-sans text-xs text-near-black/55 transition hover:bg-white disabled:opacity-25"
                        >
                          omlaag
                        </button>
                        <button
                          type="button"
                          onClick={() => verwijder(repeat, i)}
                          disabled={items.length <= repeat.min}
                          className="rounded-lg px-2 py-1 font-sans text-xs text-amber-700 transition hover:bg-white disabled:opacity-25"
                        >
                          verwijderen
                        </button>
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      {repeat.fields.map((field) => (
                        <Veld
                          key={field.path}
                          field={field}
                          content={content}
                          siteId={siteId}
                          basis={`${repeat.path}.${i}`}
                          onChange={wijzig}
                        />
                      ))}
                    </div>
                  </div>
                ))}

                <div>
                  <button
                    type="button"
                    onClick={() => voegToe(repeat)}
                    disabled={items.length >= repeat.max}
                    className="rounded-xl border border-dashed border-emerald/40 px-4 py-2 font-sans text-sm font-medium text-emerald transition hover:bg-emerald/8 disabled:opacity-40"
                  >
                    {repeat.singular} toevoegen
                  </button>
                  {items.length >= repeat.max && (
                    <span className="ml-3 font-sans text-xs text-near-black/45">
                      Meer dan {repeat.max} past niet in dit ontwerp.
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </section>
      </div>

      {/* Geschiedenis en terugzetten. */}
      <section className="grid gap-4 rounded-2xl border border-emerald-deep/10 bg-white p-5 shadow-[0_12px_40px_rgba(1,63,64,0.05)] md:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Wat je eerder online zette</h2>
            <p className="mt-1 font-sans text-sm text-near-black/60">
              Terugzetten maakt er eerst een concept van. Je bekijkt het en zet het daarna
              zelf online, dus er gaat nooit per ongeluk iets live.
            </p>
          </div>
          {heeftConcept && (
            <button
              type="button"
              disabled={bezig}
              onClick={() => doe(() => conceptWeggooien(siteId))}
              className="rounded-xl border border-emerald-deep/15 px-4 py-2 font-sans text-sm text-amber-700 transition hover:border-amber-500 disabled:opacity-50"
            >
              Concept weggooien
            </button>
          )}
        </div>

        {revisies.length === 0 ? (
          <p className="font-sans text-sm text-near-black/55">
            Je hebt nog niets gepubliceerd vanuit de editor.
          </p>
        ) : (
          <ul className="grid gap-1.5">
            {revisies.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-deep/8 px-4 py-3"
              >
                <span className="font-sans text-sm text-near-black/75">
                  Versie {r.version} - {datum(r.created_at)}
                  <span className="text-near-black/45"> - {BRON_LABEL[r.source]}</span>
                </span>
                <button
                  type="button"
                  disabled={bezig}
                  onClick={() => doe(() => versieTerugzetten(r.id), false)}
                  className="font-sans text-sm font-semibold text-emerald transition hover:underline disabled:opacity-50"
                >
                  Terugzetten
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
