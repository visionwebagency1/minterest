-- ============================================================================
-- Minterest - TESTDATA: twee demo-sites op twee domeinen
-- ----------------------------------------------------------------------------
-- GEEN migratie. Dit bestand hoort niet in de reeks 0001..0018 en hoeft nooit
-- op productie te draaien. Het bestaat om aan te tonen wat fase 1 belooft: twee
-- verschillende websites, op twee verschillende domeinen, uit een en dezelfde
-- renderer, zonder deploy. Een nieuwe klant is een rij, geen build.
--
-- Wat het doet:
--   1. zet de zes templates in web_templates (idempotent, op slug);
--   2. maakt een demo-klant;
--   3. maakt twee live sites met elk een eigen domein en een eigen template;
--   4. vult hun content met de demo-content uit websites/renderer/templates.
--
-- Draai het in de SQL-editor na 0018. Onderaan staat hoe je het weer opruimt.
--
-- Let op: de domeinen hieronder zijn testdomeinen. Ze hoeven nergens naartoe te
-- wijzen; je test lokaal met een Host-header (zie websites/README.md).
-- ============================================================================

-- ── 1. De templates uit de renderer ─────────────────────────────────────────
insert into public.web_templates (slug, name, description, preview_image, thumbnail, plan_slugs, max_pages, status, sort_order)
values
  ('atelier', 'Atelier', 'Editorial en rustig, met een grote foto voorop en een prijslijst die leest als een kaart.', '/templates/atelier/hero.jpg', '/templates/atelier/hero.jpg', array['start','groei'], 5, 'beschikbaar', 1),
  ('kade', 'Kade', 'Stevig en zakelijk. Gedeelde hero, harde cijfers eronder en je telefoonnummer altijd in beeld.', '/templates/kade/hero.jpg', '/templates/kade/hero.jpg', array['start','groei'], 5, 'beschikbaar', 2),
  ('bloem', 'Bloem', 'Beeldvullende hero, openingstijden direct eronder en de kaart als echte menukaart.', '/templates/bloem/hero.jpg', '/templates/bloem/hero.jpg', array['start','groei'], 5, 'beschikbaar', 3),
  ('praktijk', 'Praktijk', 'Licht en geruststellend. Wachttijd en vergoeding staan meteen boven de vouw.', '/templates/praktijk/hero.jpg', '/templates/praktijk/hero.jpg', array['start','groei'], 5, 'beschikbaar', 4),
  ('vakman', 'Vakman', 'Fotografie voorop, met een werkgalerij en je werkgebied duidelijk benoemd.', '/templates/vakman/hero.jpg', '/templates/vakman/hero.jpg', array['start','groei'], 5, 'beschikbaar', 5),
  ('noord', 'Noord', 'De rustigste van de zes. Kop op wit, brede foto eronder, diensten als genummerde lijst.', '/templates/noord/hero.jpg', '/templates/noord/hero.jpg', array['start','groei'], 5, 'beschikbaar', 6)
on conflict (slug) do update set
  name          = excluded.name,
  description   = excluded.description,
  preview_image = excluded.preview_image,
  thumbnail     = excluded.thumbnail,
  plan_slugs    = excluded.plan_slugs,
  max_pages     = excluded.max_pages,
  status        = excluded.status,
  sort_order    = excluded.sort_order;

-- ── 2. De demo-klant ────────────────────────────────────────────────────────
insert into public.customers (company_name, contact_name, email, notes)
select 'Minterest Demo', 'Interne testdata', 'demo@minterest.nl',
       'Testklant voor de renderer. Veilig te verwijderen.'
where not exists (select 1 from public.customers where email = 'demo@minterest.nl');

-- ── 3 en 4. De twee sites met hun content ───────────────────────────────────
do $$
declare
  v_customer uuid;
  v_site     uuid;
  v_template uuid;
begin
  select id into v_customer from public.customers where email = 'demo@minterest.nl' limit 1;

  -- Studio Atelier op demo-atelier.minterest.nl, template atelier
  select id into v_template from public.web_templates where slug = 'atelier';
  select id into v_site from public.web_sites where lower(primary_domain) = 'demo-atelier.minterest.nl';

  if v_site is null then
    insert into public.web_sites
      (customer_id, template_id, tier, name, primary_domain, status, content_source, published_at)
    values (v_customer, v_template, 'start', 'Studio Atelier', 'demo-atelier.minterest.nl', 'live', 'supabase', now())
    returning id into v_site;
  else
    update public.web_sites
       set template_id = v_template, name = 'Studio Atelier', status = 'live', content_source = 'supabase'
     where id = v_site;
  end if;

  insert into public.web_site_content (site_id, locale, data)
  values (v_site, 'nl', '{"business":{"name":"Studio Atelier","claim":"Haar en huid, met aandacht","phone":"023 842 19 05","email":"hallo@studioatelier.nl","street":"Gedempte Oude Gracht 84","postcode":"2011 GT","city":"Haarlem","hours":[{"days":"Dinsdag en woensdag","time":"09:00 - 18:00"},{"days":"Donderdag","time":"09:00 - 21:00"},{"days":"Vrijdag en zaterdag","time":"09:00 - 17:00"},{"days":"Zondag en maandag","time":"Gesloten"}]},"nav":[{"label":"Behandelingen","href":"#behandelingen"},{"label":"De studio","href":"#studio"},{"label":"Prijzen","href":"#behandelingen"},{"label":"Contact","href":"#contact"}],"hero":{"kicker":"Kapsalon in hartje Haarlem","title":"Een coupe die bij jouw haar past","accent":"jouw haar","text":"Wij nemen de tijd. Eerst kijken en luisteren, dan pas knippen. Zo loop je naar buiten met haar dat thuis net zo goed zit als hier.","primary":{"label":"Maak een afspraak","href":"#contact"},"secondary":{"label":"Bekijk de prijzen","href":"#behandelingen"},"image":"/templates/atelier/hero.jpg","badges":["Vandaag nog een plek vrij","Werkt met natuurlijke producten","Ook zonder afspraak mogelijk"]},"intro":{"kicker":"De studio","title":"Rust, ruimte en iemand die luistert","body":["Studio Atelier is een kleine salon aan de Gedempte Oude Gracht. Twee stoelen, geen wachtrij en alle tijd voor het gesprek dat aan een goede coupe voorafgaat.","We werken met producten op natuurlijke basis, ook voor kleur. Beter voor je haar, en je ruikt het niet de hele week nog."],"image":"/templates/atelier/a.jpg","points":["Altijd dezelfde kapper, je hoeft je verhaal niet opnieuw te doen","Advies over onderhoud thuis, zonder dat je de halve schap mee moet","Rolstoeltoegankelijk en met een kinderstoel"]},"services":{"kicker":"Behandelingen","title":"Wat we doen, en wat het kost","intro":"Prijzen zijn inclusief wassen, drogen en stylen. Kleurbehandelingen bespreken we altijd eerst.","items":[{"icon":"scissors","title":"Knippen dames","text":"Wassen, knippen, drogen en stylen. Inclusief advies voor thuis.","price":"€ 42,50"},{"icon":"scissors","title":"Knippen heren","text":"Strak knippen met schaar of tondeuse, baard bijwerken kan erbij.","price":"€ 29,50"},{"icon":"brush","title":"Kleuren en highlights","text":"Uitgroei, volledige kleur of highlights met folie, altijd na een kleurtest.","price":"vanaf € 65"},{"icon":"droplet","title":"Keratine behandeling","text":"Voor pluizig of beschadigd haar. Resultaat houdt drie tot vier maanden aan.","price":"vanaf € 120"},{"icon":"sparkle","title":"Bruidskapsel","text":"Proefkapsel, de dag zelf aan huis of in de studio. In overleg samengesteld.","price":"op aanvraag"},{"icon":"heart","title":"Kinderen tot 12 jaar","text":"Rustig knippen, in hun eigen tempo, met een eigen spiegel.","price":"€ 19,50"}]},"feature":{"kicker":"Producten","title":"Wat we gebruiken, kun je meenemen","body":["We werken met een kleine, zorgvuldig gekozen lijn: shampoo, conditioner en styling zonder siliconen en sulfaten.","Je bent niet verplicht iets te kopen. Maar als je thuis hetzelfde resultaat wilt, weet je in elk geval waarmee."],"image":"/templates/atelier/b.jpg","points":["Vegan en niet op dieren getest","Navulverpakking beschikbaar","Advies op jouw haartype"]},"testimonials":[{"quote":"Voor het eerst een kapper die vraagt hoeveel tijd ik s ochtends aan mijn haar wil besteden. Het antwoord was vijf minuten, en het lukt.","name":"Marije de Bruin","role":"Klant sinds 2022"},{"quote":"Rustige plek, geen harde muziek, en ze doen precies wat je vraagt. Mijn dochter durft er nu ook.","name":"Erik Havenaar","role":"Haarlem"}],"cta":{"title":"Even bellen is vaak het snelst","text":"Bel of app ons voor een afspraak. Losse plekken vallen regelmatig vrij, ook op korte termijn.","button":"Bel 023 842 19 05"}}'::jsonb)
  on conflict (site_id, locale) do update set
    data       = excluded.data,
    updated_at = now();

  -- Kade Installatietechniek op demo-kade.minterest.nl, template kade
  select id into v_template from public.web_templates where slug = 'kade';
  select id into v_site from public.web_sites where lower(primary_domain) = 'demo-kade.minterest.nl';

  if v_site is null then
    insert into public.web_sites
      (customer_id, template_id, tier, name, primary_domain, status, content_source, published_at)
    values (v_customer, v_template, 'start', 'Kade Installatietechniek', 'demo-kade.minterest.nl', 'live', 'supabase', now())
    returning id into v_site;
  else
    update public.web_sites
       set template_id = v_template, name = 'Kade Installatietechniek', status = 'live', content_source = 'supabase'
     where id = v_site;
  end if;

  insert into public.web_site_content (site_id, locale, data)
  values (v_site, 'nl', '{"business":{"name":"Kade Installatietechniek","claim":"Verwarming, water en duurzaam wonen","phone":"075 614 22 80","email":"planning@kade-installatie.nl","street":"Havenstraat 17","postcode":"1506 PH","city":"Zaandam","kvk":"61240385","area":"Zaanstreek, Waterland en Amsterdam-Noord","hours":[{"days":"Maandag t/m vrijdag","time":"07:30 - 17:00"},{"days":"Zaterdag","time":"Op afspraak"},{"days":"Storingsdienst","time":"24 uur per dag"}]},"nav":[{"label":"Diensten","href":"#diensten"},{"label":"Werkgebied","href":"#werkgebied"},{"label":"Over ons","href":"#over"},{"label":"Contact","href":"#contact"}],"hero":{"kicker":"Installatiebedrijf in Zaandam","title":"Storing vandaag gemeld, vandaag iemand langs","accent":"vandaag","text":"Cv, warmtepompen, leidingwerk en sanitair. Voor particulieren en voor beheerders, in de hele Zaanstreek en Amsterdam-Noord.","primary":{"label":"Storing melden","href":"#contact"},"secondary":{"label":"Bekijk onze diensten","href":"#diensten"},"image":"/templates/kade/hero.jpg","badges":["Storingsdienst 24 uur","Gecertificeerd volgens BRL 6000","Vaste prijs vooraf"]},"intro":{"kicker":"Over ons","title":"Vier monteurs, geen callcenter","body":["Kade is een klein installatiebedrijf. Je belt met de planning, niet met een centrale, en de monteur die langskomt kent je installatie de volgende keer nog.","We werken sinds 2009 in de Zaanstreek, veel voor vaste klanten en voor vier verenigingen van eigenaren."],"image":"/templates/kade/a.jpg","points":["Altijd een prijsopgave voordat we beginnen","Materiaal op voorraad in de bus, meestal in een bezoek klaar","Twee jaar garantie op ons werk"]},"services":{"kicker":"Diensten","title":"Waar we voor komen","intro":"Van een lekkende kraan tot een complete overstap naar een warmtepomp.","items":[{"icon":"flame","title":"Cv-ketel en onderhoud","text":"Plaatsen, vervangen en jaarlijks onderhoud. Ook storingen buiten kantooruren."},{"icon":"bolt","title":"Warmtepompen","text":"Advies, plaatsing en inregeling. We rekenen vooraf door of je woning geschikt is."},{"icon":"droplet","title":"Loodgieterswerk","text":"Lekkages, leidingwerk, afvoeren en waterdruk. Snel opgelost, netjes achtergelaten."},{"icon":"wrench","title":"Badkamer en toilet","text":"Complete installatie van sanitair, in overleg met je tegelzetter of aannemer."},{"icon":"shield","title":"Onderhoudscontract","text":"Jaarlijkse beurt, voorrang bij storing en korting op het uurtarief."},{"icon":"check","title":"Keuring en rapportage","text":"Inspectie en rapport voor verkoop, verhuur of een vereniging van eigenaren."}]},"feature":{"kicker":"Duurzaam","title":"Eerst rekenen, dan pas een warmtepomp","body":["Een warmtepomp is niet in elke woning een goed idee. We kijken naar isolatie, radiatoren en je huidige verbruik voordat we iets aanraden.","Past het niet, dan zeggen we dat. Past het wel, dan krijg je een berekening met de verwachte besparing en de subsidie die je kunt aanvragen."],"image":"/templates/kade/b.jpg","points":["Berekening van je werkelijke besparing","Hulp bij de ISDE-subsidie","Ook hybride oplossingen"]},"stats":[{"value":"16 jaar","label":"in de Zaanstreek"},{"value":"24 uur","label":"storingsdienst"},{"value":"2 jaar","label":"garantie op ons werk"},{"value":"4.8","label":"gemiddelde beoordeling"}],"testimonials":[{"quote":"Op zondagavond gebeld met een lekkage, maandagochtend om half acht stond er iemand. Prijs was precies wat aan de telefoon was gezegd.","name":"Jeroen Kramer","role":"Particulier, Wormerveer"},{"quote":"Ze doen het onderhoud van 48 woningen voor ons. Afspraken worden nagekomen en de rapportage is op orde.","name":"Sandra Wolters","role":"Beheerder VvE, Zaandam"}],"cta":{"title":"Storing of een vraag over je installatie?","text":"Bel ons of laat je nummer achter. Bij een storing bellen we binnen het uur terug.","button":"Bel 075 614 22 80"}}'::jsonb)
  on conflict (site_id, locale) do update set
    data       = excluded.data,
    updated_at = now();

end $$;

-- ── Controleren ─────────────────────────────────────────────────────────────
-- Dit is precies wat de renderer doet bij een binnenkomend verzoek:
--   select site_id, tier, template_slug from public.get_site_by_domain('demo-atelier.minterest.nl');
--   select site_id, tier, template_slug from public.get_site_by_domain('demo-kade.minterest.nl');

-- ── Opruimen ────────────────────────────────────────────────────────────────
-- delete from public.web_sites
--  where primary_domain in ('demo-atelier.minterest.nl', 'demo-kade.minterest.nl');
-- delete from public.customers where email = 'demo@minterest.nl';
