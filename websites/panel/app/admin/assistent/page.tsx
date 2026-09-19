import Link from 'next/link'

import { requireAdmin } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { TOKENS_PER_MINUUT } from '@/lib/assistent/model'
import { Regelaar } from './Regelaar'

export const dynamic = 'force-dynamic'

/**
 * Het verbruik van de assistent, per site, deze maand.
 *
 * De klant ziet minuten, wij zien tokens en euro's. Die twee naast elkaar zijn
 * het enige eerlijke antwoord op de vraag of de prijs van Groei en Pro klopt.
 */

interface VerbruikRij {
  site_id: string
  period_start: string
  minutes_included: number
  minutes_extra: number
  tokens_in: number
  tokens_out: number
  cost_eur: number
  messages: number
  blocked: boolean
  web_sites: { name: string; tier: string } | null
}

interface BerichtRij {
  id: string
  created_at: string
  role: string
  content: unknown
  cost_eur: number
  web_ai_threads: { site_id: string } | null
}

function euro(n: number): string {
  return `€ ${n.toLocaleString('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export default async function AdminAssistent({
  searchParams,
}: {
  searchParams: Promise<{ site?: string }>
}) {
  await requireAdmin()
  const { site } = await searchParams
  const supabase = await createClient()

  const periode = new Date()
  const maand = `${periode.getFullYear()}-${String(periode.getMonth() + 1).padStart(2, '0')}-01`

  const { data } = await supabase
    .from('web_ai_usage')
    .select(
      'site_id, period_start, minutes_included, minutes_extra, tokens_in, tokens_out, cost_eur, messages, blocked, web_sites(name, tier)',
    )
    .eq('period_start', maand)
    .order('cost_eur', { ascending: false })

  const rijen = (data as unknown as VerbruikRij[] | null) ?? []
  const totaal = rijen.reduce((som, r) => som + Number(r.cost_eur ?? 0), 0)

  let berichten: BerichtRij[] = []
  if (site) {
    const { data: msg } = await supabase
      .from('web_ai_messages')
      .select('id, created_at, role, content, cost_eur, web_ai_threads!inner(site_id)')
      .eq('web_ai_threads.site_id', site)
      .order('created_at', { ascending: false })
      .limit(40)
    berichten = (msg as unknown as BerichtRij[] | null) ?? []
  }

  return (
    <div className="grid gap-6">
      <div>
        <span className="font-sans text-xs font-semibold uppercase tracking-[0.22em] text-emerald">
          Deze maand
        </span>
        <h1 className="mt-1.5 text-2xl font-semibold md:text-3xl">Assistent</h1>
        <p className="mt-2 max-w-prose font-sans text-sm text-near-black/60">
          Wat de assistent ons kost, per site. Een uur is {(TOKENS_PER_MINUUT * 60).toLocaleString('nl-NL')}{' '}
          tokens. Loopt een site hard op, dan is dat geen misbruik maar een signaal: die
          klant heeft waarschijnlijk meer nodig dan zijn plan biedt.
        </p>
      </div>

      <div className="rounded-2xl border border-emerald-deep/10 bg-white p-5 shadow-[0_12px_40px_rgba(1,63,64,0.05)]">
        <span className="font-sans text-xs font-semibold uppercase tracking-[0.18em] text-near-black/45">
          Kosten deze maand
        </span>
        <p className="mt-1 text-3xl font-semibold tabular-nums">{euro(totaal)}</p>
      </div>

      {rijen.length === 0 ? (
        <p className="rounded-2xl border border-emerald-deep/10 bg-white p-6 font-sans text-sm text-near-black/60">
          Nog geen verbruik deze maand.
        </p>
      ) : (
        <ul className="grid gap-2">
          {rijen.map((r) => {
            const budget = r.minutes_included + r.minutes_extra
            const gebruikt = Math.round((r.tokens_in + r.tokens_out) / TOKENS_PER_MINUUT)
            const over = Math.max(0, budget - gebruikt)
            return (
              <li
                key={r.site_id}
                className="grid gap-3 rounded-2xl border border-emerald-deep/10 bg-white px-5 py-4"
              >
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <Link
                    href={`/admin/sites/${r.site_id}`}
                    className="min-w-0 flex-1 font-semibold hover:text-emerald"
                  >
                    {r.web_sites?.name ?? 'Onbekende site'}
                    <span className="ml-2 font-sans text-xs font-semibold uppercase tracking-wider text-emerald">
                      {r.web_sites?.tier}
                    </span>
                  </Link>
                  <span className="font-sans text-sm tabular-nums text-near-black/60">
                    {gebruikt} van {budget} min
                  </span>
                  <span className="font-sans text-sm tabular-nums text-near-black/60">
                    {(r.tokens_in + r.tokens_out).toLocaleString('nl-NL')} tokens
                  </span>
                  <span className="font-sans text-sm font-semibold tabular-nums">
                    {euro(Number(r.cost_eur ?? 0))}
                  </span>
                  {r.blocked && (
                    <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 font-sans text-xs font-semibold text-amber-800">
                      geblokkeerd
                    </span>
                  )}
                </div>

                <Regelaar
                  siteId={r.site_id}
                  periode={r.period_start}
                  geblokkeerd={r.blocked}
                  minutenOver={over}
                  meelezen={site === r.site_id}
                />

                {site === r.site_id && (
                  <div className="grid gap-2 border-t border-emerald-deep/10 pt-3">
                    {berichten.length === 0 ? (
                      <p className="font-sans text-sm text-near-black/50">
                        Nog geen berichten van deze klant.
                      </p>
                    ) : (
                      berichten.map((b) => (
                        <div
                          key={b.id}
                          className={`rounded-xl px-3.5 py-2.5 font-sans text-sm ${
                            b.role === 'user'
                              ? 'bg-emerald/8 text-near-black/85'
                              : 'bg-cream/60 text-near-black/70'
                          }`}
                        >
                          <span className="block text-xs uppercase tracking-wider text-near-black/40">
                            {b.role === 'user' ? 'Klant' : 'Assistent'} -{' '}
                            {new Date(b.created_at).toLocaleString('nl-NL')}
                          </span>
                          <span className="mt-1 block whitespace-pre-line">
                            {typeof b.content === 'string' ? b.content : JSON.stringify(b.content)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
