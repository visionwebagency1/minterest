import { isSupabaseConfigured } from '@/lib/env'
import { PlatformShell } from './PlatformShell'

/**
 * Wat je ziet op het platformdomein zelf (sites.minterest.nl of localhost).
 *
 * Hier hoort geen klant bij, dus in plaats van een 404 tonen we of de renderer
 * gezond is. Niet indexeerbaar: dit is gereedschap, geen pagina.
 */
export function PlatformStatus({ host }: { host: string }) {
  return (
    <PlatformShell>
      <span className="font-sans text-xs font-semibold uppercase tracking-[0.22em] text-mint">
        Minterest Websites
      </span>
      <h1 className="font-display text-3xl font-semibold md:text-4xl">
        Renderer <span className="text-lime-accent">actief</span>
      </h1>
      <p className="max-w-prose text-cream/70">
        Dit is het platformdomein. Klant-sites draaien op hun eigen domein: de
        renderer leest dat domein, zoekt de bijbehorende site op en rendert het
        template van die klant.
      </p>

      <dl className="grid gap-3 rounded-2xl border border-mint/20 bg-emerald-deep/40 p-6 font-sans text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-cream/60">Host</dt>
          <dd className="font-medium">{host || 'onbekend'}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-cream/60">Supabase</dt>
          <dd className="font-medium">
            {isSupabaseConfigured ? 'geconfigureerd' : 'nog niet ingesteld'}
          </dd>
        </div>
      </dl>

      <p className="font-sans text-sm text-cream/45">
        Voorbeelden van de templates staan op <code className="text-mint">/preview</code>.
      </p>
    </PlatformShell>
  )
}
