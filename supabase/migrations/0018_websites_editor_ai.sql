-- ============================================================================
-- Minterest - migration 0018: eigen editor, revisies en de AI-assistent
-- ----------------------------------------------------------------------------
-- Ronde 2 van het abonnementsplatform (zie 23_websites_abonnement_masterplan.md
-- versie 2). Wat er verandert en waarom:
--
-- 1. Elke klant mag zelf bewerken, ook Start.
--    De oude regel "Start-klanten kunnen zelf niets bewerken" beschermde de
--    marge niet, hij kostte juist handen: elke tekstwijziging kwam bij ons
--    terecht. Zelf bewerken kost ons nul per wijziging en verkoopt beter.
--    Het verschil tussen de plannen zit nu in hulp, niet in rechten.
--
-- 2. Sanity gaat eruit, de editor komt op deze database.
--    Sanity rekent per gebruiker, en een dataset plus login per klant loopt op
--    een abonnement van 30 euro direct in de marge. Bovendien moet de
--    AI-assistent gestructureerde content schrijven tegen een schema dat wij
--    bezitten, met validatie, concept en geschiedenis. Dat is hier een tabel.
--    content_source 'sanity' blijft in de check staan zodat bestaande rijen
--    niet breken, maar wordt niet meer gebruikt.
--
-- 3. Bewerken raakt een concept, niet de live site.
--    web_site_content krijgt een draft-kolom. De renderer leest alleen data.
--    Publiceren kopieert draft naar data en legt de vorige versie vast in
--    web_content_revisions. Dat is de terugknop, en die is onmisbaar zodra een
--    AI mag schrijven.
--
-- 4. De AI-assistent krijgt een meter.
--    Groei 60 minuten per maand, Pro 180, Start geen. De klant ziet minuten,
--    wij rekenen in tokens en euro's. De meter staat in de database en wordt
--    door de server bijgewerkt met de service-role: een klant kan hem lezen
--    maar nooit schrijven. Dat is de regel die de marge nu beschermt.
--
-- Run na 0017.
-- ============================================================================

-- ── 1. Plannen: editor voor iedereen, AI-minuten als nieuw onderscheid ──────
alter table public.web_plans
  add column if not exists ai_minutes_monthly int not null default 0;

comment on column public.web_plans.ai_minutes_monthly is
  'Inbegrepen minuten AI-assistent per maand. Vervalt op de incassodatum, spaart niet op.';

comment on column public.web_plans.editor_enabled is
  'Mag de klant zelf bewerken. Sinds ronde 2 waar voor alle plannen.';

comment on column public.web_plans.included_change_requests is
  'Inbegrepen wijzigingen die wij uitvoeren. Sinds ronde 2 nul: de klant doet het
   zelf of laat het de assistent doen. Aanvragen zijn betaald meerwerk.';

update public.web_plans set
  editor_enabled           = true,
  included_change_requests = 0,
  ai_minutes_monthly       = case slug
                               when 'start' then 0
                               when 'groei' then 60
                               when 'pro'   then 180
                             end;

-- De teksten van de plannen, gelijk aan src/data/websitePlans.ts.
update public.web_plans set
  tagline  = 'Professioneel online, alles zelf in de hand.',
  features = array[
    'Template-website uit de galerij',
    'Tot 5 paginas',
    'Eigen domein, hosting en SSL',
    'Eigen editor: pas zelf alle teksten en fotos aan',
    'Maandelijks opzegbaar'
  ]
where slug = 'start';

update public.web_plans set
  tagline  = 'Laat de assistent het werk doen.',
  features = array[
    'Alles van Start',
    'Assistent: 1 uur per maand wijzigen in gewone taal',
    'Tot 10 paginas',
    'Eigen domein, hosting en SSL',
    'Maandelijks opzegbaar'
  ]
where slug = 'groei';

update public.web_plans set
  tagline  = 'Maatwerk ontwerp, met de meeste hulp.',
  features = array[
    'Maatwerk ontwerp, geen template',
    'Assistent: 3 uur per maand',
    'Onbeperkt aantal paginas',
    'Eigen editor',
    'Prioriteit support'
  ]
where slug = 'pro';

-- ── 2. Content: concept naast publicatie ────────────────────────────────────
alter table public.web_site_content
  add column if not exists draft          jsonb,
  add column if not exists draft_updated_at timestamptz,
  add column if not exists published_at   timestamptz,
  add column if not exists published_by   uuid references auth.users (id) on delete set null;

comment on column public.web_site_content.data is
  'De gepubliceerde content. Alleen dit rendert de renderer.';
comment on column public.web_site_content.draft is
  'Het concept waarin klant, assistent en admin werken. Null = geen open concept.';

-- De klant mag nu wel zijn eigen concept schrijven. Alleen de draft-kolommen:
-- publiceren loopt via publish_site_content(), zodat er altijd een revisie is.
drop policy if exists "Klant bewerkt eigen concept" on public.web_site_content;
create policy "Klant bewerkt eigen concept"
  on public.web_site_content for update to authenticated
  using (exists (
    select 1 from public.web_sites s
     where s.id = web_site_content.site_id
       and s.customer_id = public.current_customer_id()
  ))
  with check (exists (
    select 1 from public.web_sites s
     where s.id = web_site_content.site_id
       and s.customer_id = public.current_customer_id()
  ));

-- De klant mag data niet rechtstreeks aanraken: die kolom is de live site.
create or replace function public.web_content_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- publish_site_content() zet deze vlag: dat is de enige nette weg naar data,
  -- en die legt altijd een revisie vast.
  if current_setting('minterest.publishing', true) = 'on' then
    return new;
  end if;
  if public.is_admin() then
    return new;
  end if;
  -- Niet-admins (klanten in de browser) mogen alleen het concept wijzigen.
  if new.data is distinct from old.data then
    raise exception 'De live content wijzig je niet rechtstreeks. Gebruik publiceren.';
  end if;
  new.draft_updated_at := now();
  return new;
end;
$$;

drop trigger if exists web_site_content_guard on public.web_site_content;
create trigger web_site_content_guard
  before update on public.web_site_content
  for each row execute function public.web_content_guard();

-- ── 3. Revisies: elke publicatie is terug te draaien ────────────────────────
create table if not exists public.web_content_revisions (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  site_id     uuid not null references public.web_sites (id) on delete cascade,
  locale      text not null default 'nl',
  version     int not null,
  data        jsonb not null,            -- de content zoals hij na deze publicatie live stond
  source      text not null default 'klant' check (source in ('klant', 'ai', 'admin', 'systeem')),
  summary     text,                      -- korte omschrijving, bij ai het verzoek van de klant
  created_by  uuid references auth.users (id) on delete set null
);

comment on table public.web_content_revisions is
  'Geschiedenis van gepubliceerde content. De terugknop van de editor en van de assistent.';

create index if not exists web_content_revisions_site_idx
  on public.web_content_revisions (site_id, created_at desc);

alter table public.web_content_revisions enable row level security;

drop policy if exists "Klant leest eigen revisies" on public.web_content_revisions;
create policy "Klant leest eigen revisies"
  on public.web_content_revisions for select to authenticated
  using (exists (
    select 1 from public.web_sites s
     where s.id = web_content_revisions.site_id
       and s.customer_id = public.current_customer_id()
  ));

drop policy if exists "Admins beheren revisies" on public.web_content_revisions;
create policy "Admins beheren revisies"
  on public.web_content_revisions for all
  using (public.is_admin()) with check (public.is_admin());

grant select on public.web_content_revisions to authenticated;

-- Publiceren: concept naar live, met een revisie. Een klant mag dit voor zijn
-- eigen site aanroepen; de functie controleert dat zelf.
create or replace function public.publish_site_content(
  p_site_id uuid,
  p_locale  text default 'nl',
  p_source  text default 'klant',
  p_summary text default null
)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.web_site_content%rowtype;
begin
  if not public.is_admin()
     and not exists (select 1 from public.web_sites s
                      where s.id = p_site_id
                        and s.customer_id = public.current_customer_id()) then
    raise exception 'Geen toegang tot deze site.';
  end if;

  select * into v_row from public.web_site_content
   where site_id = p_site_id and locale = p_locale
   for update;

  if not found then
    raise exception 'Geen content gevonden voor deze site.';
  end if;

  if v_row.draft is null then
    raise exception 'Er is niets te publiceren.';
  end if;

  -- Alleen binnen deze transactie: de guard laat de schrijfactie naar data door.
  perform set_config('minterest.publishing', 'on', true);

  update public.web_site_content set
    data         = v_row.draft,
    draft        = null,
    version      = v_row.version + 1,
    published_at = now(),
    published_by = auth.uid(),
    updated_at   = now(),
    updated_by   = auth.uid()
   where id = v_row.id;

  insert into public.web_content_revisions
    (site_id, locale, version, data, source, summary, created_by)
  values
    (p_site_id, p_locale, v_row.version + 1, v_row.draft, p_source, p_summary, auth.uid());

  perform set_config('minterest.publishing', 'off', true);

  return v_row.version + 1;
end;
$$;

revoke all on function public.publish_site_content(uuid, text, text, text) from public;
grant execute on function public.publish_site_content(uuid, text, text, text) to authenticated;

-- Terugdraaien: zet een oude revisie terug als concept, zodat de klant hem
-- eerst bekijkt en daarna zelf publiceert. Nooit meteen live.
create or replace function public.restore_content_revision(p_revision_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rev public.web_content_revisions%rowtype;
begin
  select * into v_rev from public.web_content_revisions where id = p_revision_id;
  if not found then
    raise exception 'Revisie niet gevonden.';
  end if;

  if not public.is_admin()
     and not exists (select 1 from public.web_sites s
                      where s.id = v_rev.site_id
                        and s.customer_id = public.current_customer_id()) then
    raise exception 'Geen toegang tot deze site.';
  end if;

  update public.web_site_content set
    draft            = v_rev.data,
    draft_updated_at = now(),
    updated_at       = now(),
    updated_by       = auth.uid()
   where site_id = v_rev.site_id and locale = v_rev.locale;
end;
$$;

revoke all on function public.restore_content_revision(uuid) from public;
grant execute on function public.restore_content_revision(uuid) to authenticated;

-- ── 4. De AI-assistent: gesprekken en de meter ──────────────────────────────
create table if not exists public.web_ai_threads (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  site_id     uuid not null references public.web_sites (id) on delete cascade,
  title       text,                     -- eerste vraag van de klant, afgekort
  archived    boolean not null default false
);

comment on table public.web_ai_threads is 'Gesprekken van de klant met de assistent, per site.';

create index if not exists web_ai_threads_site_idx on public.web_ai_threads (site_id, updated_at desc);

create table if not exists public.web_ai_messages (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  thread_id     uuid not null references public.web_ai_threads (id) on delete cascade,
  role          text not null check (role in ('user', 'assistant', 'tool', 'system')),
  content       jsonb not null,          -- tekst en tool-aanroepen, zoals de API ze teruggeeft
  -- Verbruik van deze beurt. Alleen gevuld bij assistant-berichten.
  tokens_in     int not null default 0,
  tokens_out    int not null default 0,
  tokens_cached int not null default 0,
  cost_eur      numeric(10,4) not null default 0,
  model         text,
  -- Heeft deze beurt de content gewijzigd, en welke revisie werd het?
  revision_id   uuid references public.web_content_revisions (id) on delete set null
);

comment on table public.web_ai_messages is
  'Elke beurt van een gesprek, met het verbruik. Zo leest het admin precies mee.';

create index if not exists web_ai_messages_thread_idx on public.web_ai_messages (thread_id, created_at);

-- De meter: een rij per site per maand.
create table if not exists public.web_ai_usage (
  id             uuid primary key default gen_random_uuid(),
  site_id        uuid not null references public.web_sites (id) on delete cascade,
  period_start   date not null,          -- eerste dag van de periode, gelijk aan de incassodatum
  minutes_included int not null default 0,
  minutes_extra    int not null default 0,  -- bijgekochte of door ons bijgeschreven uren
  tokens_in      bigint not null default 0,
  tokens_out     bigint not null default 0,
  tokens_cached  bigint not null default 0,
  messages       int not null default 0,
  cost_eur       numeric(10,2) not null default 0,
  blocked        boolean not null default false,  -- handmatig op slot bij misbruik
  updated_at     timestamptz not null default now(),
  unique (site_id, period_start)
);

comment on table public.web_ai_usage is
  'Verbruik van de assistent per site per maand. De klant ziet minuten, wij zien tokens en euros.';

-- De omrekening die de klant een "uur" geeft. Een uur is 500.000 tokens,
-- in de praktijk ruim veertig wijzigingsverzoeken. Staat hier als functie
-- zodat de app, het admin en de database dezelfde rekensom gebruiken.
create or replace function public.web_ai_tokens_per_minute()
returns int language sql immutable as $$ select 500000 / 60 $$;

-- Hoeveel minuten heeft deze site nog? Negatief kan niet: minimaal nul.
create or replace function public.web_ai_minutes_left(p_site_id uuid, p_period date default date_trunc('month', now())::date)
returns int
language sql
stable
security definer
set search_path = public
as $$
  select greatest(
    0,
    coalesce(u.minutes_included, 0) + coalesce(u.minutes_extra, 0)
      - (coalesce(u.tokens_in, 0) + coalesce(u.tokens_out, 0)) / public.web_ai_tokens_per_minute()
  )::int
  from public.web_ai_usage u
  where u.site_id = p_site_id and u.period_start = p_period;
$$;

alter table public.web_ai_threads  enable row level security;
alter table public.web_ai_messages enable row level security;
alter table public.web_ai_usage    enable row level security;

drop policy if exists "Klant leest eigen gesprekken" on public.web_ai_threads;
create policy "Klant leest eigen gesprekken"
  on public.web_ai_threads for select to authenticated
  using (exists (select 1 from public.web_sites s
                  where s.id = web_ai_threads.site_id
                    and s.customer_id = public.current_customer_id()));

drop policy if exists "Admins beheren gesprekken" on public.web_ai_threads;
create policy "Admins beheren gesprekken"
  on public.web_ai_threads for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Klant leest eigen berichten" on public.web_ai_messages;
create policy "Klant leest eigen berichten"
  on public.web_ai_messages for select to authenticated
  using (exists (select 1 from public.web_ai_threads t
                  join public.web_sites s on s.id = t.site_id
                 where t.id = web_ai_messages.thread_id
                   and s.customer_id = public.current_customer_id()));

drop policy if exists "Admins beheren berichten" on public.web_ai_messages;
create policy "Admins beheren berichten"
  on public.web_ai_messages for all using (public.is_admin()) with check (public.is_admin());

-- De meter mag de klant zien maar nooit schrijven. Schrijven doet de server met
-- de service-role, die RLS overslaat. Zonder insert- of update-policy en zonder
-- grant is de meter dus niet vanuit de browser te manipuleren.
drop policy if exists "Klant leest eigen meter" on public.web_ai_usage;
create policy "Klant leest eigen meter"
  on public.web_ai_usage for select to authenticated
  using (exists (select 1 from public.web_sites s
                  where s.id = web_ai_usage.site_id
                    and s.customer_id = public.current_customer_id()));

drop policy if exists "Admins beheren meter" on public.web_ai_usage;
create policy "Admins beheren meter"
  on public.web_ai_usage for all using (public.is_admin()) with check (public.is_admin());

grant select on public.web_ai_threads  to authenticated;
grant select on public.web_ai_messages to authenticated;
grant select on public.web_ai_usage    to authenticated;
-- Bewust geen insert of update voor authenticated: berichten en verbruik gaan
-- uitsluitend via de server, want alleen daar is de meter te vertrouwen.

-- ── 5. Wijzigingsaanvragen zijn nu meerwerk, geen tegoed ────────────────────
alter table public.web_change_requests
  add column if not exists billable boolean not null default true,
  add column if not exists quoted_eur numeric(10,2);

comment on column public.web_change_requests.billable is
  'Sinds ronde 2 standaard waar: de klant bewerkt zelf, dus wat wij doen is meerwerk.';
