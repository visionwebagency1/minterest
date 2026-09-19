# Minterest Websites - abonnementsplatform

Websites per maand onder Minterest. Bron van waarheid: `../23_websites_abonnement_masterplan.md`
(versie 2). Stand: **fase 0 klaar, fase 1 op de host-koppeling na, fase 2 klaar**, en het
datamodel is met migratie `0018` klaargezet voor de eigen editor en de assistent.

## Wat hier staat

```
websites/
  shared/     @minterest/websites-shared - brand-tokens, Tailwind-preset, datamodel-types
  renderer/   Next.js, poort 3100 - de multi-tenant renderer (elke klant-site, een app)
  panel/      Next.js, poort 3200 - admin + klantomgeving
```

De landingspagina (`/websites`) komt niet hier maar in de bestaande minterest.nl-site,
op het hoofddomein, voor SEO en vertrouwen. Dat is fase 2.

De drie delen delen dezelfde Supabase, dezelfde auth en hetzelfde design system.
`shared/brand.json` is de enige bron voor de palette en de fonts; de Tailwind-preset
en de TypeScript-tokens lezen daar allebei uit.

## Installeren en draaien

```bash
cd websites
npm install                 # installeert alle drie de workspaces in een keer
npm run dev:renderer        # http://localhost:3100
npm run dev:panel           # http://localhost:3200
npm run build               # productiebuild van beide apps
npm run lint                # tsc --noEmit over beide apps
```

Kopieer in elke app `.env.example` naar `.env.local` en vul de Supabase-waarden in
(Supabase > Settings > API). Geen secrets in code, geen `.env.local` in git.

## Database

De tabellen staan in de bestaande Supabase van het Minterest-admin, als migraties
`0015` t/m `0017` in `../supabase/migrations/`. Draai ze in volgorde in de SQL-editor
(of met `supabase db push`):

| Migratie | Wat het doet |
|---|---|
| `0015_auth_roles.sql` | Scheidt admins en klanten in `profiles.role` |
| `0016_websites_platform.sql` | Het complete datamodel plus RLS |
| `0017_websites_seed_plans.sql` | Seed van Start, Groei en Pro |
| `0018_websites_editor_ai.sql` | Eigen editor, concept en revisies, de AI-meter |

### Waarom 0015 er moet zijn

Tot nu toe gold: elke auth-gebruiker met een rij in `profiles` is admin, en de
trigger maakte die rij voor iedere nieuwe gebruiker. Zodra klanten een login
krijgen, zou elke klant dus admin zijn en alle leads, offertes en facturen kunnen
lezen. Na 0015 is een nieuwe auth-gebruiker standaard `klant`. Een admin ontstaat
alleen op twee manieren:

1. Bij het aanmaken van de gebruiker `raw_app_meta_data.role = "admin"` zetten
   (Supabase-dashboard of Admin API). `app_metadata` is niet vanuit de browser te
   zetten, dus een klant kan zich nooit zelf promoveren.
2. Een bestaande admin draait `select public.grant_admin('collega@minterest.nl');`

Alle bestaande profielen zijn door de migratie expliciet op `admin` gezet, dus het
huidige team behoudt zijn toegang.

### Het datamodel

| Tabel | Rol |
|---|---|
| `web_plans` | Start, Groei, Pro: prijs, features, max paginas, inbegrepen AI-minuten |
| `web_templates` | De galerij: preview, voor welke plannen, config-schema |
| `customers` | Bestaand klantenboek, uitgebreid met `auth_user_id` en `mollie_customer_id` |
| `web_subscriptions` | Abonnement per klant, gespiegeld aan Mollie (mandaat, status, volgende incasso) |
| `web_sites` | De website: template, tier, domein, status, content-bron, Sanity- en Vercel-referentie |
| `web_site_content` | JSON-content per site: `data` is live, `draft` is het concept |
| `web_content_revisions` | Elke publicatie bewaard, met bron (klant, ai, admin). De terugknop |
| `web_ai_threads` / `web_ai_messages` | De gesprekken met de assistent, met verbruik per beurt |
| `web_ai_usage` | De meter: minuten, tokens en euro's per site per maand |
| `web_domains` | Domein per site met Vercel-, DNS- en SSL-status plus de DNS-instructies |
| `leads` | Bestaande inbox, uitgebreid met gekozen plan, template en gewenst domein |
| `web_change_requests` | Wijzigingsaanvragen, sinds ronde 2 betaald meerwerk |
| `invoices` | Bestaande facturen, uitgebreid met abonnement, Mollie-betaling en periode |

Drie bestaande tabellen worden hergebruikt in plaats van gedupliceerd (`customers`,
`leads`, `invoices`), zodat er een klantenboek, een inbox en een factuurreeks blijft.

Alle nieuwe tabellen hebben het voorvoegsel `web_`. Deze database is gedeeld met
het offerte- en factuuradmin, waar `site_content` al bestaat als CMS van de
hoofdsite. Het voorvoegsel maakt in een oogopslag duidelijk wat bij het
abonnementsplatform hoort en sluit naamsbotsingen uit.

### Toegang

RLS staat op elke tabel aan, met drie niveaus:

- **anon**: alleen actieve plannen en beschikbare templates lezen, en een lead
  insturen. Verder niets.
- **klant**: alleen de eigen rijen, via `public.current_customer_id()`. Sinds `0018`
  mag elke klant, ook Start, zijn eigen **concept** schrijven. De live kolom `data`
  blijft buiten bereik: daar kom je alleen via `publish_site_content()`, en die legt
  altijd een revisie vast. De regel die de marge nu beschermt is niet meer een
  bewerkverbod maar **de AI-meter**: `web_ai_usage` heeft geen insert- of
  update-policy en geen grant voor `authenticated`, dus alleen de server schrijft
  hem, met de service-role. Vanuit de browser is hij niet op te hogen.
- **admin**: alles, via `public.is_admin()`.

De renderer leest nooit rechtstreeks uit de tabellen, maar via
`public.get_site_by_domain(host)`. Die functie geeft alleen live sites terug en
alleen renderbare velden, dus interne referenties en klantgegevens komen er nooit uit.

## Klaar in fase 0

- Drie workspaces met gedeelde basis, beide apps builden en typechecken schoon.
- Renderer: proxy leest het host-domein en geeft het als `x-site-host` door.
- Panel: login op hetzelfde Supabase-account, sessie via cookies, admin en
  klantomgeving gescheiden op rol, uitloggen werkt.
- Datamodel compleet met RLS, de drie plannen geseed.
- Healthchecks op `/api/health` in beide apps.

## Volgende fases

- **Fase 1 afmaken** - host naar site via `get_site_by_domain()`, per site eigen meta,
  sitemap en robots. De zes templates staan er al.
- **Fase 3** - de editor in de klantomgeving, op het gedeelde template-schema, met
  voorbeeld, publiceren en terugdraaien.
- **Fase 4** - panel: de echte schermen voor admin en klant.
- **Fase 5** - de AI-assistent met de meter, server-side, met tools die alleen het
  concept raken.
- **Fase 6** - domeinautomatisering via de Vercel Domains API.
- **Fase 7** - webshop als apart product: onze front-end, WooCommerce als motor.
- **Fase 8** - Pro-workflow vanuit Claude Code.
- **Fase 9** - Mollie Subscriptions, bewust als laatste. Tot dan factureren we met de hand.

Sanity is geschrapt. De reden staat in hoofdstuk 2 van het masterplan: het rekent per
gebruiker, en de assistent heeft een contentschema nodig dat wij zelf bezitten.
