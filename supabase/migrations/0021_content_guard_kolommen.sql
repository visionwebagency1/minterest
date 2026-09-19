-- ============================================================================
-- Minterest - migration 0021: de guard bewaakt ook de boekhouding van een versie
-- ----------------------------------------------------------------------------
-- 0018 en 0019 houden een klant weg bij web_site_content.data. Maar de
-- update-policy laat hem de hele rij aanraken, en daar zitten meer velden in
-- die niet van hem zijn: version, published_at en published_by. Dat is de
-- administratie van wat er wanneer online is gezet, en die hoort alleen door
-- publish_site_content() geschreven te worden.
--
-- Weinig kwaad op zichzelf, maar de geschiedenis is straks de terugknop van de
-- assistent. Een versieteller die niet klopt maakt die geschiedenis onbetrouwbaar
-- precies op het moment dat je hem nodig hebt.
--
-- De guard zet die velden daarom terug in plaats van een fout te geven: de klant
-- probeert dit nooit bewust, dus een foutmelding zou alleen verwarren.
--
-- Run na 0020.
-- ============================================================================

create or replace function public.web_content_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- publish_site_content() zet deze vlag: de nette weg naar data, en die legt
  -- altijd een revisie vast.
  if current_setting('minterest.publishing', true) = 'on' then
    return new;
  end if;

  -- Geen ingelogde gebruiker betekent: service-role, migratie of SQL-editor.
  -- Dat is de server, en die mag alles.
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  -- Klanten mogen alleen het concept wijzigen, nooit de live content.
  if new.data is distinct from old.data then
    raise exception 'De live content wijzig je niet rechtstreeks. Gebruik publiceren.';
  end if;

  -- De administratie van een publicatie is niet van de klant.
  new.version      := old.version;
  new.published_at := old.published_at;
  new.published_by := old.published_by;
  new.site_id      := old.site_id;
  new.locale       := old.locale;

  new.updated_at       := now();
  new.updated_by       := auth.uid();
  new.draft_updated_at := now();

  return new;
end;
$$;
