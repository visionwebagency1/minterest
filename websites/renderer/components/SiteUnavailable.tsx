import type { SiteMiss } from '@/lib/site'
import { PlatformShell } from './PlatformShell'

/**
 * Het domein wijst hierheen, maar er valt nog niets te tonen.
 *
 * Dit gebeurt echt: een klant zet zijn DNS goed voordat zijn site live staat.
 * Een harde 404 zou dan lijken alsof er iets stuk is. In plaats daarvan een
 * rustige pagina die uitlegt wat er aan de hand is, met onze naam eronder.
 *
 * De bezoeker krijgt altijd dezelfde geruststellende tekst. Wat er precies
 * misgaat staat alleen in de regel eronder en alleen als het aan ons ligt,
 * zodat wij het bij een telefoontje meteen kunnen plaatsen.
 */

const REDEN: Record<SiteMiss, string | null> = {
  niet_geconfigureerd: 'Renderer heeft nog geen Supabase-instellingen.',
  geen_site: null,
  geen_template: 'Er is nog geen template gekozen voor deze site.',
  geen_content: 'De content van deze site is nog niet compleet.',
}

export function SiteUnavailable({ host, reason }: { host: string; reason: SiteMiss }) {
  const detail = REDEN[reason]

  return (
    <PlatformShell>
      <span className="font-sans text-xs font-semibold uppercase tracking-[0.22em] text-mint">
        {host}
      </span>
      <h1 className="font-display text-3xl font-semibold md:text-4xl">
        Deze website is <span className="text-lime-accent">bijna klaar</span>
      </h1>
      <p className="max-w-prose text-cream/70">
        Het domein staat goed ingesteld, de site staat nog niet online. Dat duurt
        meestal niet lang meer.
      </p>
      {detail && <p className="font-sans text-sm text-cream/45">{detail}</p>}

      <p className="font-sans text-sm text-cream/45">
        Is dit jouw website en wil je weten hoe het ervoor staat? Mail{' '}
        <a className="text-mint underline underline-offset-4" href="mailto:info@minterest.nl">
          info@minterest.nl
        </a>
        .
      </p>
    </PlatformShell>
  )
}
