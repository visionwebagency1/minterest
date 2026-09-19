-- ============================================================================
-- Minterest - TOEGANG: admin en demo-klant klaarzetten
-- ----------------------------------------------------------------------------
-- GEEN migratie. Eenmalig draaien nadat de twee accounts zijn bevestigd.
--
-- De accounts zijn al aangemaakt via de signup-API:
--   visionprive@gmail.com             -> wordt admin
--   visionprive+demoklant@gmail.com   -> blijft klant, gekoppeld aan de demo-klant
--
-- Het plusje in dat tweede adres is geen trucje maar noodzaak: Supabase wil een
-- uniek e-mailadres per gebruiker, en Gmail bezorgt alles achter een plus in
-- dezelfde inbox. Twee accounts, een postvak.
--
-- Bevestig eerst beide adressen (klik de twee mails, of zet ze in het dashboard
-- onder Authentication > Users op confirmed). Daarna dit script draaien.
-- ============================================================================

-- ── 1. Admin ────────────────────────────────────────────────────────────────
-- Niet via public.grant_admin(): die functie eist dat de aanroeper zelf al admin
-- is, en in de SQL-editor is er geen ingelogde gebruiker. Daarom rechtstreeks.
update public.profiles
   set role = 'admin'
 where lower(email) = 'visionprive@gmail.com';

-- Staat er nog geen profiel (de trigger maakt hem bij het aanmaken van de
-- gebruiker), dan maken we hem alsnog aan.
insert into public.profiles (id, email, role)
select u.id, u.email, 'admin'
  from auth.users u
 where lower(u.email) = 'visionprive@gmail.com'
   and not exists (select 1 from public.profiles p where p.id = u.id);

-- ── 2. Demo-klant ───────────────────────────────────────────────────────────
-- Koppelt de klantgebruiker aan de demo-klant uit seed_demo_sites.sql, zodat
-- public.current_customer_id() hem vindt en hij zijn eigen site ziet.
update public.customers
   set auth_user_id = (select id from auth.users where lower(email) = 'visionprive+demoklant@gmail.com')
 where email = 'demo@minterest.nl';

-- ── Controleren ─────────────────────────────────────────────────────────────
-- Hier hoort 'admin' en 'klant' uit te komen, in die volgorde:
--   select email, role from public.profiles
--    where lower(email) in ('visionprive@gmail.com', 'visionprive+demoklant@gmail.com')
--    order by role;
--
-- En hier hoort een uuid te staan, geen null:
--   select company_name, auth_user_id from public.customers where email = 'demo@minterest.nl';
