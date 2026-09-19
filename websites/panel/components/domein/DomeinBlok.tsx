'use client'

import { useState, useTransition } from 'react'

import type { DomeinRij } from '@/lib/domeinen'
import { domeinControleren, domeinKoppelen, type DomeinUitkomst } from '@/lib/domeinacties'

/**
 * De domeinstatus, met de DNS-instructies erbij.
 *
 * Dit scherm bestaat omdat DNS het enige onderdeel van dit product is waar de
 * klant zelf iets technisch moet doen, meestal bij een partij waar wij niet bij
 * kunnen. Daarom staan de regels hier letterlijk zoals ze ingevoerd moeten
 * worden, met een kopieerknop, en staat er bij dat het een dag kan duren. Die
 * ene zin scheelt de meeste telefoontjes.
 */

const STAPPEN = [
  { sleutel: 'gekoppeld', label: 'Domein aangemeld bij ons' },
  { sleutel: 'dns', label: 'DNS wijst naar ons' },
  { sleutel: 'ssl', label: 'Beveiligde verbinding actief' },
] as const

function stapKlaar(rij: DomeinRij, sleutel: (typeof STAPPEN)[number]['sleutel']): boolean {
  if (sleutel === 'gekoppeld') return rij.vercel_status !== 'niet_gekoppeld'
  if (sleutel === 'dns') return rij.dns_verified
  return rij.ssl_status === 'actief'
}

export function DomeinBlok({
  siteId,
  domein,
  magKoppelen,
}: {
  siteId: string
  domein: DomeinRij | undefined
  /** De klant controleert alleen; koppelen doet het admin. */
  magKoppelen: boolean
}) {
  const [bezig, start] = useTransition()
  const [melding, setMelding] = useState<DomeinUitkomst | null>(null)
  const [invoer, setInvoer] = useState(domein?.name ?? '')
  const [gekopieerd, setGekopieerd] = useState<string | null>(null)

  function doe(actie: () => Promise<DomeinUitkomst>) {
    start(async () => setMelding(await actie()))
  }

  async function kopieer(waarde: string) {
    try {
      await navigator.clipboard.writeText(waarde)
      setGekopieerd(waarde)
      setTimeout(() => setGekopieerd(null), 1500)
    } catch {
      // Zonder klembordrechten: de waarde staat er gewoon, dan typt hij hem over.
    }
  }

  return (
    <section className="grid gap-5 rounded-2xl border border-emerald-deep/10 bg-white p-6 shadow-[0_12px_40px_rgba(1,63,64,0.05)]">
      <div>
        <h2 className="text-lg font-semibold">Je domein</h2>
        <p className="mt-1 max-w-prose font-sans text-sm text-near-black/60">
          {domein
            ? 'Hieronder zie je of je domein al naar je website wijst.'
            : 'Zodra je domein bij ons is aangemeld, staan hier de instellingen die je bij je domeinprovider moet invullen.'}
        </p>
      </div>

      {magKoppelen && (
        <div className="flex flex-wrap items-end gap-2">
          <label className="grid flex-1 gap-1.5">
            <span className="font-sans text-sm font-medium">Domeinnaam</span>
            <input
              value={invoer}
              onChange={(e) => setInvoer(e.target.value)}
              placeholder="kapsalonnoor.nl"
              className="w-full rounded-xl border border-emerald-deep/15 bg-white px-3.5 py-2.5 font-sans text-sm outline-none focus:border-emerald"
            />
          </label>
          <button
            type="button"
            disabled={bezig || !invoer.trim()}
            onClick={() => doe(() => domeinKoppelen(siteId, invoer))}
            className="rounded-xl bg-emerald px-4 py-2.5 font-sans text-sm font-semibold text-cream transition hover:bg-emerald-deep disabled:opacity-40"
          >
            Koppelen
          </button>
        </div>
      )}

      {melding && (
        <p
          className={`rounded-xl px-4 py-2.5 font-sans text-sm ${
            melding.ok ? 'bg-mint/15 text-emerald-deep' : 'bg-amber-500/10 text-amber-800'
          }`}
        >
          {melding.bericht}
        </p>
      )}

      {!domein ? (
        <p className="font-sans text-sm text-near-black/55">
          Er is nog geen domein gekoppeld.
        </p>
      ) : (
        <>
          <div className="grid gap-2">
            <p className="font-sans text-base font-semibold">{domein.name}</p>
            <ol className="grid gap-1.5">
              {STAPPEN.map((stap) => {
                const klaar = stapKlaar(domein, stap.sleutel)
                return (
                  <li key={stap.sleutel} className="flex items-center gap-2.5 font-sans text-sm">
                    <span
                      className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-xs ${
                        klaar ? 'bg-emerald text-cream' : 'bg-emerald-deep/10 text-near-black/40'
                      }`}
                    >
                      {klaar ? '✓' : ''}
                    </span>
                    <span className={klaar ? 'text-near-black/80' : 'text-near-black/50'}>
                      {stap.label}
                    </span>
                  </li>
                )
              })}
            </ol>
            {domein.error_message && (
              <p className="font-sans text-sm text-amber-700">{domein.error_message}</p>
            )}
          </div>

          {!domein.dns_verified && domein.dns_instructions?.length > 0 && (
            <div className="grid gap-3 border-t border-emerald-deep/10 pt-5">
              <div>
                <h3 className="font-semibold">Dit zet je bij je domeinprovider</h3>
                <p className="mt-1 max-w-prose font-sans text-sm text-near-black/60">
                  Log in waar je je domein hebt gekocht en zoek naar DNS of naamservers. Voeg
                  daar deze regels toe. Weet je niet hoe, stuur ons dit schermpje door, dan
                  kijken we mee.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[30rem] font-sans text-sm">
                  <thead>
                    <tr className="border-b border-emerald-deep/10 text-left text-xs uppercase tracking-wider text-near-black/45">
                      <th className="pb-2 font-semibold">Type</th>
                      <th className="pb-2 font-semibold">Naam</th>
                      <th className="pb-2 font-semibold">Waarde</th>
                      <th className="pb-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {domein.dns_instructions.map((regel, i) => (
                      <tr key={i} className="border-b border-emerald-deep/5 last:border-0">
                        <td className="py-2 font-medium">{regel.type}</td>
                        <td className="py-2">{regel.naam}</td>
                        <td className="py-2 font-mono text-xs">{regel.waarde}</td>
                        <td className="py-2 text-right">
                          <button
                            type="button"
                            onClick={() => kopieer(regel.waarde)}
                            className="font-sans text-xs font-semibold text-emerald hover:underline"
                          >
                            {gekopieerd === regel.waarde ? 'gekopieerd' : 'kopieer'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="font-sans text-sm text-near-black/55">
                Na het aanpassen kan het tot 24 uur duren voordat het overal werkt. Meestal
                is het binnen een uur klaar.
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 border-t border-emerald-deep/10 pt-4">
            <button
              type="button"
              disabled={bezig}
              onClick={() => doe(() => domeinControleren(domein.id))}
              className="rounded-xl border border-emerald-deep/15 px-4 py-2 font-sans text-sm font-medium transition hover:border-emerald disabled:opacity-50"
            >
              {bezig ? 'Bezig met controleren...' : 'Controleer opnieuw'}
            </button>
            {domein.last_checked_at && (
              <span className="font-sans text-xs text-near-black/45">
                Laatst gecontroleerd{' '}
                {new Date(domein.last_checked_at).toLocaleString('nl-NL', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
          </div>
        </>
      )}
    </section>
  )
}
