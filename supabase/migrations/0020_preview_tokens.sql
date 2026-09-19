-- ============================================================================
-- Minterest - migration 0020: het concept veilig kunnen bekijken
-- ----------------------------------------------------------------------------
-- De editor uit fase 3 heeft een knop "bekijk voorbeeld". Die moet het concept
-- tonen zoals het eruitziet, dus in de renderer, met het echte template.
--
-- Dat is lastiger dan het klinkt. De renderer kent geen ingelogde gebruikers:
-- hij draait met de anon-sleutel en leest alleen via get_site_by_domain(), die
-- bewust alleen gepubliceerde content van live sites teruggeeft. Het concept mag
-- daar niet bij komen, anders is elk concept van elke klant publiek.
--
-- De oplossing is een kortlopend token. Het panel vraagt er een aan voor de
-- eigen site (de functie controleert het eigenaarschap), de renderer wisselt dat
-- token in voor de conceptcontent. Voordelen boven een gedeeld geheim in de
-- omgeving: het is per site, het verloopt vanzelf, het is in te trekken, en er
-- hoeft geen service-role-sleutel in de renderer te staan.
--
-- Run na 0019.
-- ============================================================================

create table if not exists public.web_preview_tokens (
  token       text primary key,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  site_id     uuid not null references public.web_sites (id) on delete cascade,
  created_by  uuid references auth.users (id) on delete set null
);

comment on table public.web_preview_tokens is
  'Kortlopende sleutels waarmee de renderer een concept mag tonen. Verlopen vanzelf.';

create index if not exists web_preview_tokens_site_idx on public.web_preview_tokens (site_id);
create index if not exists web_preview_tokens_expires_idx on public.web_preview_tokens (expires_at);

-- Niemand leest of schrijft deze tabel rechtstreeks: alles loopt via de twee
-- functies hieronder. Geen policies en geen grants betekent dat RLS alles weert.
alter table public.web_preview_tokens enable row level security;

/**
 * Vraagt een voorbeeldlink aan voor je eigen site. Admins mogen het voor elke
 * site. Oude tokens van dezelfde site vervallen meteen, zodat een gedeelde link
 * niet eeuwig blijft werken.
 */
create or replace function public.create_preview_token(p_site_id uuid, p_minutes int default 60)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token text;
begin
  if not public.is_admin()
     and not exists (select 1 from public.web_sites s
                      where s.id = p_site_id
                        and s.customer_id = public.current_customer_id()) then
    raise exception 'Geen toegang tot deze site.';
  end if;

  delete from public.web_preview_tokens
   where site_id = p_site_id or expires_at < now();

  v_token := encode(gen_random_bytes(24), 'hex');

  insert into public.web_preview_tokens (token, site_id, expires_at, created_by)
  values (v_token, p_site_id, now() + make_interval(mins => greatest(5, least(p_minutes, 1440))), auth.uid());

  return v_token;
end;
$$;

revoke all on function public.create_preview_token(uuid, int) from public;
grant execute on function public.create_preview_token(uuid, int) to authenticated;

/**
 * Wisselt een token in voor de conceptcontent. Dit is wat de renderer aanroept,
 * met de anon-sleutel. Geeft alleen terug wat nodig is om te renderen: het
 * template en de content. Geen klantgegevens, geen interne referenties.
 *
 * Valt terug op de gepubliceerde content als er geen concept openstaat, zodat
 * "bekijk voorbeeld" ook werkt vlak na publiceren.
 */
create or replace function public.get_site_draft_by_token(p_token text)
returns table (
  site_id       uuid,
  template_slug text,
  site_name     text,
  content       jsonb,
  is_draft      boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select s.id,
         t.slug,
         s.name,
         coalesce(sc.draft, sc.data, '{}'::jsonb),
         sc.draft is not null
    from public.web_preview_tokens p
    join public.web_sites s on s.id = p.site_id
    left join public.web_templates t on t.id = s.template_id
    left join public.web_site_content sc on sc.site_id = s.id and sc.locale = 'nl'
   where p.token = p_token
     and p.expires_at > now()
   limit 1;
$$;

revoke all on function public.get_site_draft_by_token(text) from public;
grant execute on function public.get_site_draft_by_token(text) to anon, authenticated;
