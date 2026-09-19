'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'

import { blokkeren, minutenBijschrijven, type Uitkomst } from './acties'

/** De knoppen per site: uren bijschrijven, blokkeren, meelezen. */
export function Regelaar({
  siteId,
  periode,
  geblokkeerd,
  minutenOver,
  meelezen,
}: {
  siteId: string
  periode: string
  geblokkeerd: boolean
  minutenOver: number
  meelezen: boolean
}) {
  const [bezig, start] = useTransition()
  const [melding, setMelding] = useState<Uitkomst | null>(null)

  function doe(actie: () => Promise<Uitkomst>) {
    start(async () => setMelding(await actie()))
  }

  const knop =
    'rounded-lg border border-emerald-deep/15 px-3 py-1.5 font-sans text-xs font-medium transition hover:border-emerald disabled:opacity-40'

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={bezig}
        onClick={() => doe(() => minutenBijschrijven(siteId, periode, 60))}
        className={knop}
      >
        Uur bijschrijven
      </button>
      <button
        type="button"
        disabled={bezig}
        onClick={() => doe(() => blokkeren(siteId, periode, !geblokkeerd))}
        className={knop}
      >
        {geblokkeerd ? 'Weer vrijgeven' : 'Blokkeren'}
      </button>
      <Link
        href={meelezen ? '/admin/assistent' : `/admin/assistent?site=${siteId}`}
        className={knop}
      >
        {meelezen ? 'Gesprekken verbergen' : 'Gesprekken meelezen'}
      </Link>
      <span className="font-sans text-xs text-near-black/45">{minutenOver} min over</span>
      {melding && (
        <span
          className={`font-sans text-xs ${melding.ok ? 'text-emerald' : 'text-amber-700'}`}
        >
          {melding.bericht}
        </span>
      )}
    </div>
  )
}
