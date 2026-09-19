-- ============================================================================
-- Minterest - migration 0019: de content-guard laat de server erdoor
-- ----------------------------------------------------------------------------
-- Reparatie op 0018. De trigger web_content_guard() weert iedereen behalve
-- admins bij de live kolom web_site_content.data, zodat een klant zijn eigen
-- site niet ongemerkt kan overschrijven. public.is_admin() kijkt naar auth.uid(),
-- en die is leeg zodra er geen ingelogde gebruiker in beeld is: in de SQL-editor,
-- in een migratie, en bij elk verzoek met de service-role.
--
-- Gevolg zonder deze reparatie: het panel kan als admin geen content publiceren,
-- de assistent kan niets wegschrijven en zelfs een seed-script loopt vast.
--
-- De regel wordt dus: de guard geldt voor de browser, niet voor de server.
-- Een verzoek zonder auth.uid() komt per definitie niet uit een klantsessie,
-- want de anon-sleutel heeft geen enkele policy die deze tabel mag schrijven.
--
-- Run na 0018.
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
  -- Dat is de server, en die mag alles. Een klant in de browser heeft altijd
  -- een auth.uid().
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  -- Klanten mogen alleen het concept wijzigen, nooit de live content.
  if new.data is distinct from old.data then
    raise exception 'De live content wijzig je niet rechtstreeks. Gebruik publiceren.';
  end if;

  new.draft_updated_at := now();
  return new;
end;
$$;
