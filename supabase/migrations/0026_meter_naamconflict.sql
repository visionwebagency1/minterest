-- ============================================================================
-- Minterest - migration 0026: naamconflict in de meter
-- ----------------------------------------------------------------------------
-- Reparatie op 0024. web_ai_periode() gaf "column reference period_start is
-- ambiguous". De oorzaak zit in de kop van de functie: bij `returns table
-- (period_start date, ...)` zijn die kolomnamen ook variabelen binnen de
-- functie. In `on conflict (site_id, period_start)` weet PL/pgSQL dan niet of
-- de kolom of de variabele bedoeld wordt, en dan stopt hij ermee.
--
-- De namen hernoemen zou het oplossen, maar die namen zijn de sleutels in het
-- antwoord dat het panel leest. Dus in plaats daarvan zeggen we tegen PL/pgSQL
-- wat hij moet doen bij twijfel: neem de kolom. Dat is in deze functie overal
-- de bedoeling, want naar de uitvoervariabelen wordt nergens verwezen.
--
-- Run na 0025.
-- ============================================================================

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
#variable_conflict use_column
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
