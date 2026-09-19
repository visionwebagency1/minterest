# Minterest Websites - abonnementsplatform

Websites per maand onder Minterest. Bron van waarheid: `../23_websites_abonnement_masterplan.md`
(versie 2). Stand: **fase 0, 1 en 2 klaar**. De renderer koppelt nu een binnenkomend
domein aan een klant-site en rendert die server-side met eigen meta, eigen robots en
eigen sitemap. Het datamodel is met `0018` klaargezet voor de editor en de assistent.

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
| `0019_content_guard_serverrol.sql` | Reparatie op 0018: de guard laat de server erdoor |
| `0020_preview_tokens.sql` | Kortlopende tokens waarmee de renderer een concept toont |
| `0021_content_guard_kolommen.sql` | De guard bewaakt ook version en published_at |
| `0022_site_fotos_storage.sql` | Bucket en policies voor de foto's van klant-sites |
| `0023_template_starter_content.sql` | Startcontent per template, voor nieuwe sites |
| `0024_assistent.sql` | De assistent mag schrijven, de meter mag tellen |
| `0025_preview_token_zonder_pgcrypto.sql` | Reparatie op 0020: tokens zonder pgcrypto |
| `0026_meter_naamconflict.sql` | Reparatie op 0024: naamconflict in web_ai_periode |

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

## Een domein wordt een website

Dit is de kern van het product, en het is een keten van vier stappen:

1. `proxy.ts` leest de host-header, maakt hem schoon (geen poort, geen www, kleine
   letters) en geeft hem door als `x-site-host`.
2. `lib/site.ts` zoekt daar de site bij via `public.get_site_by_domain(host)`. Die
   functie geeft alleen **live** sites terug en alleen renderbare velden, dus de
   renderer heeft genoeg aan de anon-sleutel en kan nooit bij klantgegevens.
3. De content wordt gecontroleerd op renderbaarheid. De database bewaart jsonb en
   garandeert de vorm niet, dus een half gevulde site wordt een nette melding in
   plaats van een witte pagina of een crash.
4. `app/page.tsx` rendert het template van die klant, met zijn eigen Google Fonts,
   zijn eigen metadata en LocalBusiness-markup.

Wijst een domein hierheen maar hoort er nog geen live site bij, dan komt er geen
404 maar de pagina "deze website is bijna klaar". Dat gebeurt in de praktijk
voortdurend: klanten zetten hun DNS goed voordat de site af is.

### Zelf testen zonder echte domeinen

De renderer luistert naar de host-header, dus je hebt geen DNS nodig:

```bash
npm run dev:renderer
curl -H "Host: demo-atelier.minterest.nl" http://localhost:3100/
curl -H "Host: demo-kade.minterest.nl"    http://localhost:3100/robots.txt
```

Twee demo-sites op twee domeinen zet je klaar met `../supabase/seed_demo_sites.sql`
in de SQL-editor. Dat is testdata, geen migratie, en onderaan dat bestand staat hoe
je het weer opruimt. Wil je ze in de browser zien, zet ze dan in `/etc/hosts`:

```
127.0.0.1 demo-atelier.minterest.nl demo-kade.minterest.nl
```

### SEO per klant-site

Elke site krijgt server-side zijn eigen `title`, `description`, canonical, OG-tags
en LocalBusiness-markup. De klant hoeft daar niets voor in te vullen: laat hij het
seo-blok leeg, dan leidt de renderer alles af uit zijn bedrijfsnaam en zijn hero.
`robots.txt` en `sitemap.xml` zijn domeinafhankelijk; het platformdomein en sites
die nog niet live zijn worden volledig geweerd.

## De editor (fase 3)

Elke klant bewerkt zijn eigen site, ook op Start. Het scherm staat in
`panel/app/klant/website`.

**Een schema, drie lezers.** Het contentmodel staat in `shared/src/content.ts` en
de beschrijving van wat een klant mag bewerken in `shared/src/content-editor.ts`.
De renderer rendert het, de editor maakt er een formulier van, en de assistent
gaat er straks tegen schrijven. Een veld erbij is daarmee een regel werk in plaats
van drie schermen aanpassen.

**Bewerken raakt nooit de live site.** Wijzigingen gaan naar `draft`. De renderer
leest alleen `data`. Publiceren loopt via `publish_site_content()`, in een
transactie, met een revisie erbij, zodat er geen publicatie zonder terugknop
bestaat. Terugzetten maakt van een oude versie eerst weer een concept: de klant
bekijkt hem en zet hem daarna zelf online.

**Voor publiceren wordt gecontroleerd of het compleet is**, met `contentProblems()`
uit shared. Precies dezelfde functie die de renderer gebruikt, dus wat de editor
goedkeurt, rendert ook.

**Bekijk voorbeeld** loopt via een kortlopend token (migratie `0020`). Het panel
vraagt er een aan voor de eigen site, de renderer wisselt het in voor de
conceptcontent op `/voorbeeld/<token>`. Zo hoeft er geen service-role-sleutel in de
renderer te staan en is geen enkel concept publiek.

**Foto's** gaan naar de bucket `sitefotos`, met het site-id als eerste map. Die
mapindeling is de beveiliging: de policies uit `0022` kijken naar dat eerste
mapniveau en laten een klant alleen in de map van zijn eigen site. Verkleinen en
omzetten naar WebP gebeurt in de browser, voor het uploaden, dus er is geen
server en geen beeldbibliotheek nodig en niemand zet per ongeluk een foto van
acht megabyte op zijn homepage. De harde grens van 5 MB staat alsnog in de bucket
zelf, want een grens die alleen in de browser bestaat is geen grens.

### De editor proberen

1. Draai `../supabase/seed_demo_sites.sql` (twee sites met content).
2. Draai `../supabase/seed_toegang.sql` om een admin en een demo-klant klaar te
   zetten. Bovenin dat bestand staat welke twee accounts dat zijn en dat hun
   e-mailadres eerst bevestigd moet zijn.
3. `npm run dev:panel` en `npm run dev:renderer`, log in op
   http://localhost:3200/login en ga naar "Mijn website".

## Het admin (fase 4)

`panel/app/admin`, met dezelfde login als de klantomgeving en de scheiding op rol.

- **Dashboard** met vier getallen die tot actie leiden: maandomzet uit de lopende
  abonnementen, sites online, nieuwe aanvragen en open wijzigingen. Plus een
  signaal als klanten een concept hebben klaarstaan dat ze niet online zetten,
  want dat is meestal twijfel en dan is bellen meer waard dan mailen.
- **Aanvragen**: de inbox, met status en per aanvraag alle gegevens.
- **Klant aannemen** is een knop. Hij maakt de klant aan (of hergebruikt hem op
  e-mailadres), zet er een site bij met het gekozen template, en vult die met de
  startcontent van dat template uit `0023`. De site komt op concept te staan, dus
  er gaat nog niets online. Zonder deze knop begint elke nieuwe klant met
  handwerk in de SQL-editor, en dan schaalt dit product niet.
- **Sites**: overzicht en per site naam, domein, template en status. Live zetten
  kan pas als er een domein, een template en gepubliceerde content is; een live
  site zonder content geeft de bezoeker "bijna klaar" op een domein dat de klant
  al heeft rondgestuurd.
- **Content bewerken** gebeurt in exact dezelfde editor als die de klant
  gebruikt, alleen met `admin` als bron in de geschiedenis. Twee bewerkschermen
  zouden binnen een maand uit elkaar lopen.

Nog niet gebouwd: templates beheren en wijzigingsaanvragen afhandelen. Die kunnen
voorlopig vanuit de database.

## De assistent (fase 5)

De klant chat in zijn eigen omgeving met "de Minterest Assistent" en laat zijn site
in gewone taal aanpassen. Code in `panel/lib/assistent` en `panel/app/klant/assistent`.

**De meter gaat voor de API.** De controle staat server-side en vooraf: geen minuten
over betekent geen verzoek. Een meter die je achteraf bijwerkt, of die in de
interface staat, is geen meter. Een uur is 500.000 tokens, in de praktijk ruim
veertig wijzigingsverzoeken.

**Geen service-role-sleutel nodig.** `web_ai_verbruik()` telt alleen op en kapt
negatieve waarden af, dus de klantsessie mag hem aanroepen: het ergste wat iemand
ermee kan, is zijn eigen tegoed sneller opmaken. Minuten bijschrijven blijft
admin-werk. Zo staat er geen extra geheim in een app die met internet praat.

**Een gereedschap, geen vrije tekst.** De assistent kan alleen `wijzig_website`
aanroepen met operaties op paden die in `EDITOR_GROUPS` bestaan. Alles wordt
server-side gevalideerd, en na afloop draait dezelfde `contentProblems()` als in de
editor en de renderer. Hij schrijft uitsluitend naar `draft`, dus er gaat nooit
iets rechtstreeks online, en elke publicatie krijgt `ai` als bron in de
geschiedenis.

**Kosten.** Standaard `claude-opus-5`. Gemeten aan een echt verzoek: ongeveer
6.300 tokens en €0,07 per wijziging, dus ongeveer 80 wijzigingen per uur en €5,90
voor een volledig opgebruikt uur. Groei (1 uur) blijft daarmee ruim binnen zijn
€45; Pro (3 uur) is krap als iemand hem echt volmaakt. Valt het verbruik tegen: `ANTHROPIC_MODEL=claude-sonnet-5` scheelt
ongeveer 2,5 keer. De systeemprompt en het schema worden gecachet, wat het grootste
deel van de invoer per beurt is. `/admin/assistent` toont per site het verbruik in
minuten, tokens en euro's, met knoppen om een uur bij te schrijven, te blokkeren en
de gesprekken mee te lezen.

Zet `ANTHROPIC_API_KEY` in `panel/.env.local` en een maandelijkse uitgavenlimiet in
het Anthropic-account.

## Domeinen (fase 6)

Alle klant-sites draaien op een renderer-project, dus een klant live zetten is
geen deploy maar een domein aan dat ene project koppelen. `panel/lib/vercel.ts`
is het enige dat met Vercel praat; de rest van het panel kent alleen een status
en een lijstje DNS-regels.

**De stand wordt bewaard, niet elke keer opgevraagd.** Vercel is de waarheid over
of een domein werkt, maar dat bij elke paginaweergave vragen is traag en de API
heeft limieten. `web_domains` houdt de laatste stand vast; die ververst bij het
koppelen en bij een druk op "controleer opnieuw".

**Live zetten vereist een werkend domein.** Zowel de knop als `siteLive()` eisen
`dns_verified` plus een geverifieerd domein. Een live site op een adres dat nergens
heen wijst is voor een klant niet te onderscheiden van een kapotte site.

**Het klantscherm toont de DNS-regels letterlijk**, met een kopieerknop en de zin
dat het tot 24 uur kan duren. DNS is het enige stuk van dit product waar de klant
zelf iets technisch moet doen, meestal bij een partij waar wij niet bij kunnen;
die ene zin scheelt de meeste telefoontjes. Koppelen doet het admin, de klant kan
alleen laten hercontroleren.

Zet `VERCEL_TOKEN` en `VERCEL_PROJECT_ID` in `panel/.env.local` (plus
`VERCEL_TEAM_ID` als het project onder een team valt). Zonder die waarden werkt
het panel gewoon, maar meldt het domeinblok dat Vercel nog niet is ingesteld.

## Klaar in fase 0

- Drie workspaces met gedeelde basis, beide apps builden en typechecken schoon.
- Renderer: proxy leest het host-domein en geeft het als `x-site-host` door.
- Panel: login op hetzelfde Supabase-account, sessie via cookies, admin en
  klantomgeving gescheiden op rol, uitloggen werkt.
- Datamodel compleet met RLS, de drie plannen geseed.
- Healthchecks op `/api/health` in beide apps.

## Volgende fases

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
