-- ============================================================================
-- Minterest - migration 0022: foto's van klant-sites
-- ----------------------------------------------------------------------------
-- Het laatste stuk van de editor. Zonder foto-upload kan een klant zijn site
-- niet echt zelf onderhouden, en dan klopt de belofte op de verkooppagina niet.
--
-- Een bucket voor alle klant-sites, met het site-id als eerste map:
--   sitefotos/<site_id>/<bestandsnaam>
--
-- Die mapindeling is niet cosmetisch, hij is de beveiliging: de policies kijken
-- naar de eerste map en laten een klant alleen in de map van zijn eigen site.
-- Zonder dat zou elke ingelogde klant in de foto's van elke andere kunnen.
--
-- De bucket is publiek leesbaar. Dat moet ook: de renderer draait zonder sessie
-- en de foto's staan op een openbare website. Schrijven kan alleen de eigenaar.
--
-- Verkleinen en omzetten naar WebP gebeurt in de browser, voordat er iets wordt
-- geupload. Dat scheelt een server, een beeldbibliotheek en wachttijd, en het
-- voorkomt dat iemand een foto van acht megabyte rechtstreeks op zijn homepage
-- zet. De harde grens staat hieronder alsnog in de bucket zelf, want een grens
-- die alleen in de browser bestaat, is geen grens.
--
-- Run na 0021.
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'sitefotos',
  'sitefotos',
  true,
  5242880,  -- 5 MB, ruim boven wat een verkleinde foto ooit wordt
  array['image/webp', 'image/jpeg', 'image/png', 'image/svg+xml']
)
on conflict (id) do update set
  public             = excluded.public,
  file_size_limit    = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ── Lezen: iedereen ─────────────────────────────────────────────────────────
drop policy if exists "Sitefotos zijn openbaar leesbaar" on storage.objects;
create policy "Sitefotos zijn openbaar leesbaar"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'sitefotos');

-- ── Schrijven: alleen in de map van je eigen site ───────────────────────────
-- (storage.foldername(name))[1] is het eerste mapniveau, dus het site-id.
create or replace function public.mag_bij_sitefoto(object_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin()
      or exists (
           select 1 from public.web_sites s
            where s.id::text = (storage.foldername(object_name))[1]
              and s.customer_id = public.current_customer_id()
         );
$$;

comment on function public.mag_bij_sitefoto(text) is
  'True als de ingelogde gebruiker de site bezit waar dit bestand onder valt.';

revoke all on function public.mag_bij_sitefoto(text) from public;
grant execute on function public.mag_bij_sitefoto(text) to authenticated;

drop policy if exists "Klant plaatst fotos van eigen site" on storage.objects;
create policy "Klant plaatst fotos van eigen site"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'sitefotos' and public.mag_bij_sitefoto(name));

drop policy if exists "Klant vervangt fotos van eigen site" on storage.objects;
create policy "Klant vervangt fotos van eigen site"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'sitefotos' and public.mag_bij_sitefoto(name))
  with check (bucket_id = 'sitefotos' and public.mag_bij_sitefoto(name));

drop policy if exists "Klant verwijdert fotos van eigen site" on storage.objects;
create policy "Klant verwijdert fotos van eigen site"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'sitefotos' and public.mag_bij_sitefoto(name));
