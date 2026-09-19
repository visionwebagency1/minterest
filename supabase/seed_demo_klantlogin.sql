-- ============================================================================
-- Minterest - TESTDATA: geef de demo-klant een login
-- ----------------------------------------------------------------------------
-- GEEN migratie. Hoort bij seed_demo_sites.sql en dient om de editor met een
-- echte klantsessie te kunnen proberen, in plaats van alleen met admin-rechten.
--
-- Vooraf, eenmalig, in het Supabase-dashboard:
--   Authentication > Users > Add user
--   e-mail: demo-klant@minterest.nl, een wachtwoord naar keuze,
--   "Auto confirm user" aanzetten.
--
-- Zet de rol NIET op admin. Na migratie 0015 is een nieuwe gebruiker vanzelf
-- 'klant', en dat is precies wat we hier willen testen: of Row Level Security
-- deze gebruiker bij zijn eigen site laat en nergens anders bij.
--
-- Daarna dit script draaien. Het koppelt die gebruiker aan de demo-klant, zodat
-- public.current_customer_id() hem vindt en hij de twee demo-sites ziet.
-- ============================================================================

update public.customers
   set auth_user_id = (select id from auth.users where email = 'demo-klant@minterest.nl')
 where email = 'demo@minterest.nl';

-- Controleren: dit hoort de demo-klant terug te geven.
--   select company_name, auth_user_id from public.customers where email = 'demo@minterest.nl';
--
-- En dit hoort 'klant' te zijn, niet 'admin':
--   select email, role from public.profiles
--    where id = (select id from auth.users where email = 'demo-klant@minterest.nl');

-- ── Opruimen ────────────────────────────────────────────────────────────────
-- update public.customers set auth_user_id = null where email = 'demo@minterest.nl';
-- Verwijder de gebruiker daarna in het dashboard.
