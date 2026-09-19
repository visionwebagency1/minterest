-- ============================================================================
-- Minterest - migration 0024: de assistent kan schrijven, de meter kan tellen
-- ----------------------------------------------------------------------------
-- 0018 zette de tabellen neer (web_ai_threads, web_ai_messages, web_ai_usage)
-- maar gaf ingelogde gebruikers alleen leesrecht: het idee was dat de server
-- met de service-role zou schrijven. Dat betekent een extra geheim in het panel,
-- en een geheim dat je nergens voor nodig hebt is een geheim dat een keer
-- uitlekt.
--
-- Het kan zonder, door goed te kijken naar wat een klant eigenlijk zou kunnen
-- misbruiken. De meter kan alleen omhoog: web_ai_verbruik() telt op en trekt
-- nooit af. Een klant die deze functie zelf zou aanroepen, verbruikt dus zijn
-- eigen tegoed sneller. Dat is geen aanval, dat is zichzelf in de voet schieten.
-- Het bijschrijven van minuten (minutes_extra) blijft wel admin-werk, want daar
-- zit het geld in.
--
-- Zo schrijft de server met de gewone sessie van de klant, blijft RLS de enige
-- grens, en staat er geen service-role-sleutel in een app die met internet praat.
--
-- Run na 0023.
-- ============================================================================

-- ── Gesprekken: een klant mag die van zijn eigen site aanmaken ──────────────
drop policy if exists "Klant start gesprek op eigen site" on public.web_ai_threads;
create policy "Klant start gesprek op eigen site"
  on public.web_ai_threads for insert to authenticated
  with check (exists (select 1 from public.web_sites s
                       where s.id = web_ai_threads.site_id
                         and s.customer_id = public.current_customer_id()));

drop policy if exists "Klant werkt eigen gesprek bij" on public.web_ai_threads;
create policy "Klant werkt eigen gesprek bij"
  on public.web_ai_threads for update to authenticated
  using (exists (select 1 from public.web_sites s
                  where s.id = web_ai_threads.site_id
                    and s.customer_id = public.current_customer_id()))
  with check (exists (select 1 from public.web_sites s
                       where s.id = web_ai_threads.site_id
                         and s.customer_id = public.current_customer_id()));

drop policy if exists "Klant schrijft in eigen gesprek" on public.web_ai_messages;
create policy "Klant schrijft in eigen gesprek"
  on public.web_ai_messages for insert to authenticated
  with check (exists (select 1 from public.web_ai_threads t
                       join public.web_sites s on s.id = t.site_id
                      where t.id = web_ai_messages.thread_id
                        and s.customer_id = public.current_customer_id()));

grant insert, update on public.web_ai_threads  to authenticated;
grant insert         on public.web_ai_messages to authenticated;

-- ── De meter ────────────────────────────────────────────────────────────────

/**
 * Zorgt dat er een meterstand is voor deze maand, met de inbegrepen minuten van
 * het plan van de site. Geeft terug hoeveel minuten er nog over zijn.
 *
 * De periode is de kalendermaand. Zodra Mollie erbij komt (fase 9) wordt dat de
 * incassodatum; dan verandert alleen deze functie.
 */
create or replace function public.web_ai_periode(p_site_id uuid)
returns table (
  period_start     date,
  minutes_included int,
  minutes_extra    int,
  minutes_left     int,
  blocked          boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_period  date := date_trunc('month', now())::date;
  v_minutes int;
begin
  if not public.is_admin()
     and not exists (select 1 from public.web_sites s
                      where s.id = p_site_id
                        and s.customer_id = public.current_customer_id()) then
    raise exception 'Geen toegang tot deze site.';
  end if;

  -- De inbegrepen minuten komen van het plan dat bij de tier van de site hoort.
  select coalesce(p.ai_minutes_monthly, 0) into v_minutes
    from public.web_sites s
    join public.web_plans p on p.slug = s.tier
   where s.id = p_site_id;

  insert into public.web_ai_usage (site_id, period_start, minutes_included)
  values (p_site_id, v_period, coalesce(v_minutes, 0))
  on conflict (site_id, period_start) do update
    set minutes_included = coalesce(v_minutes, 0);

  return query
    select u.period_start,
           u.minutes_included,
           u.minutes_extra,
           public.web_ai_minutes_left(p_site_id, v_period),
           u.blocked
      from public.web_ai_usage u
     where u.site_id = p_site_id and u.period_start = v_period;
end;
$$;

revoke all on function public.web_ai_periode(uuid) from public;
grant execute on function public.web_ai_periode(uuid) to authenticated;

/**
 * Telt het verbruik van een beurt bij de meter op.
 *
 * Bewust alleen optellen. Alle waarden worden op nul afgekapt, zodat een
 * negatief getal de teller niet kan terugdraaien. Dit is de reden dat deze
 * functie veilig door de klantsessie aangeroepen mag worden: het ergste wat
 * iemand ermee kan doen, is zijn eigen tegoed sneller opmaken.
 */
create or replace function public.web_ai_verbruik(
  p_site_id       uuid,
  p_tokens_in     bigint,
  p_tokens_out    bigint,
  p_tokens_cached bigint,
  p_cost_eur      numeric
)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_period date := date_trunc('month', now())::date;
begin
  if not public.is_admin()
     and not exists (select 1 from public.web_sites s
                      where s.id = p_site_id
                        and s.customer_id = public.current_customer_id()) then
    raise exception 'Geen toegang tot deze site.';
  end if;

  perform public.web_ai_periode(p_site_id);

  update public.web_ai_usage set
    tokens_in     = tokens_in     + greatest(0, coalesce(p_tokens_in, 0)),
    tokens_out    = tokens_out    + greatest(0, coalesce(p_tokens_out, 0)),
    tokens_cached = tokens_cached + greatest(0, coalesce(p_tokens_cached, 0)),
    cost_eur      = cost_eur      + greatest(0, coalesce(p_cost_eur, 0)),
    messages      = messages + 1,
    updated_at    = now()
   where site_id = p_site_id and period_start = v_period;

  return public.web_ai_minutes_left(p_site_id, v_period);
end;
$$;

revoke all on function public.web_ai_verbruik(uuid, bigint, bigint, bigint, numeric) from public;
grant execute on function public.web_ai_verbruik(uuid, bigint, bigint, bigint, numeric) to authenticated;

-- minutes_extra bijschrijven blijft admin-werk: daar zit het geld in. Dat loopt
-- via de gewone update-policy op web_ai_usage, die alleen admins hebben.
