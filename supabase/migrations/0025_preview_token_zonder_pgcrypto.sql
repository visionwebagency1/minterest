-- ============================================================================
-- Minterest - migration 0025: voorbeeldtokens zonder pgcrypto
-- ----------------------------------------------------------------------------
-- Reparatie op 0020. create_preview_token() gebruikte gen_random_bytes() uit
-- pgcrypto. Die extensie staat in Supabase niet in het public-schema maar in
-- extensions, en de functie draait met `set search_path = public`. Gevolg:
-- "function gen_random_bytes(integer) does not exist", en dus geen werkende knop
-- "bekijk voorbeeld".
--
-- Op te lossen met een schemaprefix, maar dan hangt de functie aan een extensie
-- die per omgeving ergens anders kan staan. gen_random_uuid() zit in de kern van
-- Postgres en heeft dat probleem niet. Twee uuids zonder streepjes zijn 64
-- hextekens: ruim genoeg voor een sleutel die een uur meegaat.
--
-- Run na 0024.
-- ============================================================================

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

  -- Oude tokens van deze site vervallen meteen, zodat een gedeelde link niet
  -- blijft werken. Verlopen tokens van andere sites ruimen we meteen mee op.
  delete from public.web_preview_tokens
   where site_id = p_site_id or expires_at < now();

  -- gen_random_uuid() zit in de kern van Postgres, dus geen extensie nodig.
  v_token := replace(gen_random_uuid()::text, '-', '')
          || replace(gen_random_uuid()::text, '-', '');

  insert into public.web_preview_tokens (token, site_id, expires_at, created_by)
  values (v_token, p_site_id, now() + make_interval(mins => greatest(5, least(p_minutes, 1440))), auth.uid());

  return v_token;
end;
$$;

revoke all on function public.create_preview_token(uuid, int) from public;
grant execute on function public.create_preview_token(uuid, int) to authenticated;
