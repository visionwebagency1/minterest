# MINTEREST WEBSITES — ABONNEMENTSPLATFORM (masterplan + prompts)

> Websites per maand onder Minterest. Dit vervangt WebSowieso / Nexus volledig. Eén platform, één merk. Dit document is de bron van waarheid: eerst de architectuur, dan het datamodel, dan de bouwfases als losse prompts. Lees `CLAUDE.md`. Geen em-dashes in klantgerichte teksten. Werk in fases; na elke fase stoppen, laten zien, en vragen of je door mag.
>
> **Versie 2 (ronde 2).** Gewijzigd ten opzichte van versie 1: Start mag nu zelf alles bewerken, er komt een eigen AI-assistent met een urenbudget op Groei en Pro, webshop wordt een apart product met een WordPress-backend, Sanity is geschrapt, en Mollie is verplaatst naar de allerlaatste fase.

---

## 0. STAND VAN ZAKEN (bijwerken na elke fase)

| Fase | Onderwerp | Status |
|---|---|---|
| 0 | Fundament: monorepo, datamodel, RLS, panel-login | Klaar |
| 1 | Renderer + templates | Klaar: zes templates, domein naar site, SEO per site |
| 2 | Landingspagina, bestelflow, leads, bevestigingsmails | Klaar |
| 3 | Editor in de klantomgeving | Klaar |
| 4 | Panel: admin + klantomgeving | Kern klaar: dashboard, leads, sites, content |
| 5 | AI-assistent met urenbudget | Klaar |
| 6 | Domeinautomatisering | Klaar voor de klant-brengt-domein-route |
| 7 | Webshop (apart product) | Nog niet |
| 8 | Pro-workflow | Nog niet |
| 9 | Mollie abonnementen | Nog niet, bewust als laatste |

Wat er nu draait: `websites/` met de workspaces `shared`, `renderer` en `panel`, de migraties `0015` t/m `0017`, zes templates met eigen content en fotografie in `websites/renderer/templates`, en `/website-abonnement` met bestelflow op minterest.nl.

---

## 1. HET PRODUCT

Vier producten, maandelijks, elke klant een eigen domein. De eerste drie zijn abonnementen op hetzelfde platform. De webshop is een apart product met een eigen stack.

| Plan | Prijs | Wat de klant krijgt |
|---|---|---|
| **Start** | €30 / maand | Template-website uit de galerij, tot 5 pagina's, eigen domein, hosting, SSL, en een eigen editor waarin hij **zelf alle teksten en foto's aanpast** |
| **Groei** | €45 / maand | Alles van Start, tot 10 pagina's, plus de **AI-assistent: 1 uur per maand** om zijn site in gewone taal te laten wijzigen |
| **Pro** | vanaf €60 / maand | **Maatwerk ontwerp** (geen template), onbeperkt pagina's, **AI-assistent 3 uur per maand**, prioriteit support |
| **Webshop** | vanaf €60 / maand | Eigen webshop: maatwerk front-end van ons, WooCommerce als motor eronder. Apart product, eigen fase, eigen voorwaarden |

### Wat er veranderde en waarom

**Start mag nu zelf bewerken.** In versie 1 was "Start-klanten kunnen zelf niets bewerken" de regel die de marge beschermde: wijzigingen liepen via een aanvraagformulier dat wij met de hand afhandelden. Dat beschermde de marge niet, het kostte juist handen. Zelf bewerken kost ons nul per wijziging. Het verkoopt ook beter: "je kunt alles zelf aanpassen" is op €30 een sterker verhaal dan "één wijziging per maand". Het aanvraagformulier blijft bestaan voor wie het zelf niet wil, maar is dan betaald meerwerk, geen inbegrepen recht.

**Het onderscheid tussen de plannen verschuift dus** van "wie mag bewerken" naar "hoeveel hulp krijg je bij het bewerken, en hoe ver gaat het ontwerp". Start doet het zelf met de hand. Groei laat het de AI doen, een uur per maand. Pro krijgt een eigen ontwerp en drie uur. Dat is een eerlijke trap die niemand hoeft uit te leggen.

**`web_change_requests` blijft in het datamodel**, maar met een andere betekenis: geen inbegrepen tegoed meer, maar een aanvraag voor betaald meerwerk. De teller per maand blijft nuttig om te zien welke klant beter af is met een upgrade.

### De AI-assistent, in uren

De klant chat in zijn eigen omgeving met een assistent die zijn site kan wijzigen: teksten herschrijven, een dienst toevoegen, prijzen aanpassen, een sectie omgooien, foto's van plek wisselen. Hij hoeft niet te weten dat daar Claude achter zit; hij ziet "Minterest Assistent".

Een uur is de eenheid die de klant begrijpt. Intern is het een tokenbudget:

- **1 AI-uur = 500.000 tokens** (invoer plus uitvoer; cachelezingen tellen niet mee). Gemeten aan een echt verzoek van twee delen: ongeveer 6.300 tokens per wijziging, dus **ongeveer 80 wijzigingsverzoeken per uur**. Voor een kleine ondernemer is dat ruim een uur werk.
- Groei krijgt 1 uur per maand, Pro 3 uur. Niet opsparen: de teller gaat op de incassodatum terug naar nul.
- Op = op, met een keuze: een extra uur bijkopen, of wachten tot volgende maand. Zelf bewerken in de editor blijft altijd onbeperkt, dus niemand komt stil te staan.
- De klant ziet een simpele meter ("42 minuten over deze maand"). Wij zien in het admin per site het verbruik in tokens én in euro's, zodat we meteen zien of de prijs klopt.
- **Het model is Claude Opus 5**, niet Sonnet zoals in de eerste opzet stond. De reden is niet techniek maar marge: de klant schrijft hiermee zijn eigen website, en een goedkoper model dat een op de drie verzoeken verkeerd begrijpt kost meer, want dan doet hij het twee keer of belt hij ons.

  **Gemeten kosten** (een echt verzoek, met caching aan): ongeveer **€0,07 per wijziging**. Een volledig opgebruikt uur is dus ongeveer **€5,90**. Dat betekent: Groei kost in het slechtste geval 13% van zijn €45, Pro 30% van zijn €60. Groei kan ruim uit. **Pro met drie uur is krap als iemand hem volmaakt.** Drie keuzes, in volgorde van voorkeur: (a) zo laten, want vrijwel niemand maakt zijn uren vol en het admin waarschuwt bij een uitschieter; (b) de assistent op Sonnet 5 zetten, dat scheelt ongeveer 2,5 keer en brengt Pro op maximaal €7; (c) Pro terug naar twee uur. Dit is een prijsbeslissing en geen technische: het omzetten is één omgevingsvariabele, `ANTHROPIC_MODEL=claude-sonnet-5`.

De regel die de marge nu beschermt is dus niet meer "je mag niet bewerken", maar **de meter**. Die staat in de database, wordt server-side afgedwongen, en is niet vanuit de browser te omzeilen.

## 2. DE ARCHITECTUUR

**Kernprincipe: één renderer voor alle abonnementssites, geen deploy per klant.**

- **Renderer** (`websites/renderer`, Next.js): één applicatie die élke klant-site rendert. De proxy leest het inkomende domein en geeft het als `x-site-host` door; de app zoekt de bijbehorende site en rendert het gekozen template met de content van die klant. Een nieuwe klant is een rij in de database plus een domeinkoppeling. Nul deploy.
- **Waarom Next.js en niet Vite:** klant-sites moeten indexeerbaar zijn. We hebben op minterest.nl zelf geleerd dat een Vite-SPA een lege shell aan Google geeft. Klant-sites krijgen SSR/SSG standaard, met unieke meta per pagina.
- **Landingspagina** (`/website-abonnement` in de bestaande minterest.nl-site): plannen, template-galerij, bestelflow. Op het hoofddomein voor SEO en vertrouwen. `/websites` is een echte 301 hiernaartoe.
- **Panel** (`websites/panel`, Next.js): admin en klantomgeving in één app, gescheiden op rol. Dezelfde Supabase en dezelfde login als het bestaande Minterest-admin, maar een eigen applicatie met een eigen datamodel. Niet in het offerte- en factuuradmin proppen.
- **Hosting:** alles op Vercel. Renderer als één project met alle klantdomeinen eraan gekoppeld.

### De CMS-keuze: eigen editor op Supabase, geen Sanity, geen WordPress

Versie 1 zette Sanity in voor de bewerkbare tier. Dat gaat eruit. De redenen, in volgorde van gewicht:

1. **Kosten per klant.** Sanity rekent per gebruiker zodra je buiten het gratis plan komt, en elke klant een eigen dataset met een eigen login betekent betaalde seats. Op een abonnement van €30 loopt dat direct in de marge. Supabase betalen we al, en de RLS die iedere klant bij zijn eigen rijen houdt, staat al in `0016`.
2. **De AI-assistent dwingt het af.** Claude moet gestructureerde content schrijven tegen een schema dat wij bezitten, met validatie, met een concept-versie en met een geschiedenis. Dat is één tool-call naar één tabel in onze eigen database. Via Sanity of via een WordPress-REST-API per klant zijn dat drie systemen die synchroon moeten blijven, en dan is de eis "alles zichtbaar in ons admin én in de klantomgeving" pas echt duur.
3. **WordPress per klant is precies wat dit product moet vermijden.** Een WP-installatie per klant is updates, plugins, security en backups, maal het aantal klanten. De hele reden dat er een renderer staat, is nul handen per klant.
4. **Het schema bestaat al.** `websites/renderer/templates/types.ts` is één gedeeld contentmodel voor alle zes de templates, en spiegelt `web_site_content.data`. De editor is dus een formuliergenerator over een schema dat er al is, en van template wisselen blijft één veld.

WordPress komt wél terug, maar alleen bij de webshop, en dan als **motor, niet als CMS**: producten, voorraad, orders, verzending, retouren en btw wil je niet zelf bouwen. Zie fase 7.

**Betalen** gaat via Mollie Subscriptions, maar bewust als allerlaatste fase. Tot die tijd: de klant tekent een SEPA-machtiging op papier of digitaal en wij factureren vanuit het bestaande Minterest-admin. Dat werkt prima tot een stuk of twintig klanten en het houdt de bouw niet gegijzeld door een betaalkoppeling.

**Domeinen:** klant brengt eigen domein mee of wij regelen het. Koppeling via de Vercel Domains API; klant krijgt DNS-instructies in zijn omgeving; het panel toont of het domein correct wijst en of SSL actief is.

## 3. DATAMODEL (Supabase, RLS overal aan)

Bestaand, uit migratie `0016` en `0017`:

- `web_plans` — Start, Groei, Pro: prijs, features, max pagina's, editor aan/uit
- `web_templates` — de galerij: preview, voor welke plannen, config-schema
- `customers` — bestaand klantenboek, uitgebreid met `auth_user_id` en `mollie_customer_id`
- `web_subscriptions` — abonnement per klant, gespiegeld aan Mollie
- `web_sites` — de website: template, tier, domein, status, content-bron, Vercel-referentie
- `web_site_content` — JSON-content per site, volgens het gedeelde template-schema
- `web_domains` — domein met Vercel-, DNS- en SSL-status plus de DNS-instructies
- `leads` — bestaande inbox, uitgebreid met gekozen plan, template en gewenst domein
- `web_change_requests` — wijzigingsaanvragen, nu als betaald meerwerk
- `invoices` — bestaande facturen, uitgebreid met abonnement en periode

Aan te passen in een nieuwe migratie `0018`:

- **`web_plans`**: `included_change_requests` verliest zijn betekenis en wordt `0` voor alle plannen; nieuw veld `ai_minutes_monthly` (Start 0, Groei 60, Pro 180). `editor_enabled` wordt `true` voor alle drie.
- **`web_site_content`**: naast de gepubliceerde `data` een **`draft`**-kolom en een `published_at`. Bewerken raakt de concept-versie, publiceren kopieert die naar `data`. De renderer leest alleen `data`, dus een half afgemaakte wijziging komt nooit online.
- **`web_content_revisions`** (nieuw): elke publicatie bewaart de vorige versie met wie het deed (`klant`, `ai`, `admin`) en een korte omschrijving. Dit is de terugknop, en het is onmisbaar zodra een AI mag schrijven.
- **`web_ai_usage`** (nieuw): per site per maand het verbruik. Kolommen: site, periode, tokens in, tokens uit, kosten in euro's, aantal berichten. Plus een rij per gesprek voor de geschiedenis.
- **`web_ai_threads`** en **`web_ai_messages`** (nieuw): de gesprekken zelf, zodat de klant zijn historie terugziet én wij in het admin precies kunnen meelezen wat er gevraagd en gewijzigd is.
- **`web_shops`** (nieuw, pas in fase 7): koppeling tussen een site en zijn WooCommerce-backend.

RLS blijft zoals hij is: anon ziet alleen de publieke galerij en mag een lead insturen, een klant ziet alleen zijn eigen rijen via `public.current_customer_id()`, admin ziet alles via `public.is_admin()`. Twee dingen komen erbij: een klant mag nu wél zijn eigen `draft` schrijven (de oude regel die dat blokkeerde vervalt), en de AI-meter is **niet** door de klant te schrijven, alleen door de server met de service-role.

De renderer leest nooit rechtstreeks uit de tabellen maar via `public.get_site_by_domain(host)`, die alleen live sites en alleen renderbare velden teruggeeft.

---

## 4. BOUWFASES (elke fase is een prompt, na elke fase stoppen en vragen)

### FASE 1 — Renderer (klaar)
De keten staat: de proxy leest de host, `lib/site.ts` zoekt de site op via `get_site_by_domain()`, de content wordt gecontroleerd op renderbaarheid en `app/page.tsx` rendert het template van die klant. Elke site krijgt server-side zijn eigen title, description, canonical, OG-tags en LocalBusiness-markup, plus een eigen `robots.txt` en `sitemap.xml`. Domeinen die wel wijzen maar nog geen live site hebben, krijgen de pagina "deze website is bijna klaar" in plaats van een 404. Testdata voor twee sites op twee domeinen staat in `supabase/seed_demo_sites.sql`.

Wat later terugkomt: de templates zijn nu een doorlopende pagina met ankers. Zodra een template meerdere pagina's krijgt, groeit de sitemap vanzelf mee.

### FASE 2 — Landingspagina en leads (klaar)
`/website-abonnement` staat live met plannen, galerij, veelgestelde vragen, bestelflow en leads in Supabase. **Wel bijwerken zodra fase 3 en 5 er zijn:** de teksten gaan nu nog uit van "Start mag niet bewerken". Dat moet worden "bij Start pas je alles zelf aan", en Groei en Pro krijgen de AI-assistent met het urenbudget als hun belangrijkste verkoopargument. Ook `src/data/websitePlans.ts` en de vergelijkingstabel bijwerken, en op de landingspagina laten zien hoe de assistent werkt (een korte demo of een animatie van een chat die een tekst wijzigt).

### FASE 3 — De editor in de klantomgeving (klaar)
Het contentmodel is verhuisd naar `shared`, zodat renderer, editor en straks de assistent uit hetzelfde schema lezen. `shared/src/content-editor.ts` beschrijft in gewone taal wat een klant mag bewerken; de editor in `panel/app/klant/website` is een formulier over die beschrijving, niet een handgeschreven scherm per template. Bewerken schrijft naar `draft`, publiceren loopt via `publish_site_content()` met een revisie, terugzetten maakt eerst weer een concept. Voor publiceren draait `contentProblems()`, dezelfde controle die de renderer gebruikt. "Bekijk voorbeeld" werkt met een kortlopend token (migratie `0020`), zodat de renderer een concept kan tonen zonder service-role-sleutel en zonder dat concepten publiek worden.

Foto's gaan naar de bucket `sitefotos` met het site-id als eerste map; de policies uit `0022` kijken naar dat mapniveau, dus een klant komt alleen in zijn eigen map. Verkleinen en omzetten naar WebP gebeurt in de browser voordat er iets wordt geupload.

### FASE 4 — Panel: admin en klantomgeving
Admin (zelfde login als het Minterest-admin, eigen sidebar):
- Dashboard: actieve sites, MRR, nieuwe leads, open aanvragen, AI-verbruik van deze maand met de duurste sites bovenaan.
- Leads-inbox: klikbaar, status, omzetten naar klant met een site in één handeling.
- Klanten en sites: overzicht, per site de content bewerken (dezelfde editor, dan als admin), template wisselen, domeinstatus, abonnementsstatus, revisiegeschiedenis inzien, Pro-sites registreren met hun Vercel-project.
- **AI-inzage:** per site de gesprekken meelezen, het verbruik zien in minuten, tokens en euro's, handmatig uren bijschrijven, en een site tijdelijk blokkeren bij misbruik.
- Wijzigingsaanvragen: lijst, afhandelen, doorzetten naar meerwerkfactuur.
- Templates beheren: toevoegen, preview, beschikbaarheid per plan.
Klantomgeving:
- Overzicht van de site met een grote knop naar de editor en een naar de assistent.
- Plan en factuurhistorie, domeinstatus met DNS-instructies, wijzigingsaanvraag indienen, opzeggen en upgraden.
- De AI-meter, altijd zichtbaar, met een duidelijke knop om een uur bij te kopen.
Vraag of je door mag.

### FASE 5 — De AI-assistent (klaar)
Een chat in de klantomgeving die de site echt kan wijzigen, met Claude Sonnet erachter.
- **Server-side, altijd.** De API-sleutel staat nooit in de browser. Een route in het panel neemt het bericht aan, controleert of de site AI-minuten over heeft, en praat pas dan met de API.
- **Tools, geen vrije tekst.** De assistent krijgt precies de gereedschappen die hij nodig heeft: de huidige content lezen, een veld wijzigen, een sectie toevoegen of verwijderen, een foto van plek wisselen. Hij schrijft uitsluitend naar `draft`, uitsluitend binnen het schema, en kan dus geen code uitvoeren en geen andere site aanraken. Het schema wordt server-side gevalideerd voordat er iets wordt weggeschreven.
- **Voorstel, dan bevestigen.** De assistent laat zien wat hij gaat veranderen (oud naast nieuw), de klant klikt "Zet online". Publiceren schrijft een revisie met `ai` als bron, dus alles is terug te draaien.
- **De meter.** Elk antwoord telt tokens en schrijft die naar `web_ai_usage`. Op nul is de chat op slot met een vriendelijke uitleg en twee knoppen: een uur bijkopen, of zelf verder in de editor. De controle gebeurt server-side vóór het API-verzoek, niet in de interface.
- **Prompt caching aanzetten** op de systeemprompt en het contentschema. Dat scheelt het meeste geld en maakt de assistent sneller.
- **Alles dubbel zichtbaar:** de klant ziet zijn gesprekken en zijn verbruik, wij zien in het admin hetzelfde plus de kosten.
- De assistent kent de context van deze specifieke klant: zijn bedrijf, zijn branche, zijn template. Hij weet ook wat hij niet kan, en verwijst dan netjes naar een wijzigingsaanvraag.
Gebouwd zoals hierboven beschreven, met een paar aantekeningen uit de uitvoering:

- **De meter hoefde geen service-role-sleutel.** Het idee was dat de server met de service-role zou schrijven, maar dat betekent een extra geheim in een app die met internet praat. Het kan zonder, omdat `web_ai_verbruik()` alleen optelt en nooit aftrekt: het ergste wat een klant ermee kan, is zijn eigen tegoed sneller opmaken. Minuten bijschrijven blijft admin-werk, want daar zit het geld in. Zie migratie `0024`.
- **Een gereedschap, geen vrije tekst.** De assistent krijgt precies een tool: een lijst wijzigingen op paden die in het schema bestaan. Elke operatie wordt server-side getoetst, en na afloop draait `contentProblems()` over het resultaat. Een assistent die per ongeluk de bedrijfsnaam leegmaakt, komt niet langs die controle.
- **Fouten gaan terug naar de assistent, niet naar de klant.** Een ongeldig pad of een te lange lijst levert een `tool_result` met uitleg op, zodat hij het in een volgende ronde goed doet in plaats van stilletjes iets anders te veranderen.
- **Het scherm toont oud naast nieuw.** De klant moet kunnen zien wat er met zijn website gebeurt, niet erop hoeven vertrouwen.

### FASE 6 — Domeinautomatisering (klaar voor de klant-brengt-domein-route)
Het domein wordt vanuit het admin aan het renderer-project gekoppeld via de Vercel Domains API. De klant ziet in zijn omgeving de drie stappen (aangemeld, DNS wijst hierheen, beveiligde verbinding), de DNS-regels letterlijk met een kopieerknop, en een knop om opnieuw te laten controleren. De stand wordt bewaard in `web_domains` in plaats van bij elke weergave opgevraagd. Live zetten eist nu een werkend domein, zowel in de knop als server-side.

**Nog te doen:** domeinen die wij voor de klant registreren. Dat vraagt een registrar-API (bijvoorbeeld Openprovider of TransIP), een bewaking op de verlengdatum en het doorbelasten van de jaarprijs. Dat is een eigen stuk werk en staat los van de route hierboven, die de standaard blijft.

### FASE 7 — Webshop als apart product
Een webshop is geen vierde abonnementstier maar een eigen product, vanaf €60 per maand, met een opstartbedrag voor de inrichting. De opzet: **wij bouwen de front-end, WooCommerce is de motor.**
- **Backend:** één beheerde WordPress-installatie met WooCommerce per shopklant, of een multisite waarin elke shop een site is. Geen thema, geen page builder, geen bezoekersverkeer: WordPress is hier alleen database plus beheerscherm voor producten, voorraad, orders, verzending, btw en retouren. Dat scheelt maanden bouwen en het is waar Woo goed in is.
- **Front-end:** een Next.js-shop in ons eigen componentensysteem, gebouwd vanuit Claude Code, die de producten via de WooCommerce REST API of via GraphQL ophaalt. Dus snel, indexeerbaar en op merk, zonder WP-thema.
- **Afrekenen:** de checkout loopt via Woo, zodat orders, voorraad en btw kloppen zonder dat wij dat bouwen.
- **In het panel:** een shop registreren met zijn WooCommerce-backend en zijn domein, zodat abonnement, domein en klantomgeving precies werken als bij de andere producten. De klant beheert producten in het Woo-beheerscherm en zijn teksten in onze editor.
- **Wees eerlijk over de ops:** elke shop is een WordPress die onderhouden moet worden. Daarom een opstartbedrag, daarom een hogere prijs, en daarom een maximum aan shops per maand dat we aannemen.
Bouw eerst één shop end-to-end voor één klant, documenteer de stappen, en pas daarna automatiseren wat zich herhaalt.
Vraag of je door mag.

### FASE 8 — Pro-workflow (maatwerk vanuit Claude Code)
Voor Pro-klanten: een gestandaardiseerde starter (Next.js, hetzelfde componentensysteem, hetzelfde contentschema, SEO-basis) die wij per klant vanuit Claude Code uitbouwen en als eigen Vercel-project deployen. Belangrijk: het contentschema blijft gedeeld, zodat **de editor én de AI-assistent ook op een maatwerksite werken**. Dat is precies waarom Pro drie AI-uren kan krijgen zonder extra bouwwerk. In het panel een Pro-site registreren met Vercel-project en domein. Documenteer de stappen zodat elke Pro-site op dezelfde manier wordt opgezet.
Vraag of je door mag.

### FASE 9 — Mollie abonnementen (bewust als laatste)
Pas hieraan beginnen als alles hierboven draait. Tot dan: SEPA-machtiging met de hand en factureren vanuit het bestaande Minterest-admin.
Koppel dan Mollie Subscriptions: bij bestellen een Mollie-customer aanmaken, eerste betaling via iDEAL die een SEPA-mandaat vestigt, daarna een subscription op het plan. Webhooks verwerken: betaling geslaagd (abonnement actief, site naar live, AI-meter resetten), betaling mislukt (status, herinnering, na X pogingen site pauzeren), opzegging (site pauzeren aan het einde van de periode), upgrade en downgrade (plan wisselen, prorata volgens Mollie, AI-minuten meeverhuizen). Maak `invoices` aan per geslaagde incasso, in lijn met het bestaande factuurpatroon van Minterest (afzender KvK 83955526, BTW NL003932189B46). Losse AI-uren bijkopen loopt via een eenmalige Mollie-betaling, niet via het abonnement. Test in de Mollie-testmodus en laat de hele flow zien.
Geef aan het eind een compleet overzicht van het systeem en wat Arsh zelf moet instellen.

## 5. WAT ARSH ZELF REGELT (buiten de code)
- **Anthropic API-account** met een sleutel voor de assistent, en een maandelijkse uitgavenlimiet als vangnet.
- Vercel-token met rechten op het renderer-project voor de Domains API.
- Beheerde WordPress-hosting voor de webshops (pas nodig bij fase 7).
- Mollie-account met Subscriptions ingeschakeld, API-keys en webhook-URL (pas nodig bij fase 9).
- Algemene voorwaarden: opzegtermijn, betalingsvoorwaarden, wat een AI-uur is en dat ongebruikte uren vervallen, en dat wijzigingen buiten de editor betaald meerwerk zijn.
- Tien templates: er staan er zes, dezelfde structuur voor de rest.

## 6. WERKWIJZE
Fase voor fase, in volgorde. Na elke fase: stoppen, laten zien, vragen "Zal ik doorgaan naar fase X?" Nooit zelf doorlopen. Werk de statustabel in hoofdstuk 0 bij aan het eind van elke fase. Bij keuzes: kies wat het minste handen per klant kost, tenzij het Pro of de webshop betreft. Alles getest, RLS overal, geen secrets in code, geen em-dashes in klantteksten.
