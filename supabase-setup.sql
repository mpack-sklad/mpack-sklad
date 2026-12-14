-- M-PACK SKLAD – nastavení sdíleného cloudového úložiště (Supabase / PostgreSQL)
-- Spusťte v Supabase Dashboardu: SQL Editor → New query → vložte celý obsah → Run.
-- Soubor je idempotentní – jde bezpečně spustit i opakovaně (i do již běžící databáze).
-- Aplikace ukládá celý svůj stav jako jeden JSON dokument do tabulky public.app_state (řádek id = 1).
-- Přístup ke skladu mají POUZE schválení uživatelé (tabulka public.access_list).
-- Přístupy schvaluje osobně ředitel: stycha@mpack.cz.

-- ============================================================
-- 1) Sdílený stav aplikace
-- ============================================================
create table if not exists public.app_state (
  id int primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by text
);

alter table public.app_state enable row level security;

-- Oprávnění na úrovni tabulky (RLS politiky samy o sobě nestačí).
grant select, insert, update on public.app_state to authenticated;

-- Výchozí (prázdný) sdílený stav. Pokud řádek už existuje, nic se nepřepíše.
insert into public.app_state (id, data)
values (1, '{}'::jsonb)
on conflict (id) do nothing;

-- ============================================================
-- 2) Seznam přístupů – schvaluje osobně ředitel
-- ============================================================
create table if not exists public.access_list (
  email text primary key,
  approved boolean not null default false,
  requested_at timestamptz not null default now(),
  approved_by text
);

alter table public.access_list enable row level security;

grant select, insert, update, delete on public.access_list to authenticated;

-- Pomocná funkce: je přihlášený uživatel (e-mail z JWT) schválený?
-- SECURITY DEFINER – čte access_list mimo RLS, aby šla použít v politikách obou tabulek.
create or replace function public.is_approved()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.access_list
    where email = (auth.jwt() ->> 'email') and approved = true
  );
$$;

-- Uživatel smí číst jen vlastní řádek; ředitel vidí všechny žádosti.
drop policy if exists "access_list_select_own_or_admin" on public.access_list;
create policy "access_list_select_own_or_admin"
  on public.access_list for select
  to authenticated
  using (
    email = (auth.jwt() ->> 'email')
    or (auth.jwt() ->> 'email') = 'stycha@mpack.cz'
  );

-- Uživatel smí založit jen vlastní žádost a nikdy si přístup sám neschválí (approved musí být false).
drop policy if exists "access_list_insert_own_request" on public.access_list;
create policy "access_list_insert_own_request"
  on public.access_list for insert
  to authenticated
  with check (
    email = (auth.jwt() ->> 'email')
    and approved = false
  );

-- Měnit (schvalovat) smí jen ředitel.
drop policy if exists "access_list_update_admin" on public.access_list;
create policy "access_list_update_admin"
  on public.access_list for update
  to authenticated
  using ((auth.jwt() ->> 'email') = 'stycha@mpack.cz')
  with check ((auth.jwt() ->> 'email') = 'stycha@mpack.cz');

-- Mazat (zamítnout žádost / odebrat přístup) smí jen ředitel.
drop policy if exists "access_list_delete_admin" on public.access_list;
create policy "access_list_delete_admin"
  on public.access_list for delete
  to authenticated
  using ((auth.jwt() ->> 'email') = 'stycha@mpack.cz');

-- Ředitel má přístup schválený vždy (zakládající záznam).
insert into public.access_list (email, approved, approved_by)
values ('stycha@mpack.cz', true, 'ředitel – zakládající záznam')
on conflict (email) do update set approved = true;

-- ============================================================
-- 3) Politiky app_state – jen schválení uživatelé
-- ============================================================
drop policy if exists "app_state_select_authenticated" on public.app_state;
create policy "app_state_select_approved"
  on public.app_state for select
  to authenticated
  using (public.is_approved());

drop policy if exists "app_state_insert_authenticated" on public.app_state;
create policy "app_state_insert_approved"
  on public.app_state for insert
  to authenticated
  with check (public.is_approved());

drop policy if exists "app_state_update_authenticated" on public.app_state;
create policy "app_state_update_approved"
  on public.app_state for update
  to authenticated
  using (public.is_approved())
  with check (public.is_approved());

-- ============================================================
-- 4) Obchodní případy z Raynet CRM (objednávky obchodníků)
-- ============================================================
-- Plní je synchronizační Edge Function "raynet-sync" (service role klíč obchází RLS).
-- Aplikace tabulku jen čte – a to pouze schválení uživatelé.
create table if not exists public.raynet_cases (
  raynet_id bigint primary key,
  code text,
  name text,
  company_raynet_id bigint,
  company_name text,
  phase text,
  case_type text,
  status text,
  owner_name text,
  project_code text,
  project_name text,
  valid_from date,
  valid_till date,
  scheduled_end date,
  total_amount numeric,
  currency text,
  raynet_updated_at timestamptz,
  synced_at timestamptz not null default now()
);

alter table public.raynet_cases enable row level security;

grant select on public.raynet_cases to authenticated;

drop policy if exists "raynet_cases_select_approved" on public.raynet_cases;
create policy "raynet_cases_select_approved"
  on public.raynet_cases for select
  to authenticated
  using (public.is_approved());

-- ============================================================
-- 5) Role a individuální oprávnění uživatelů (access_list)
-- ============================================================
-- Role je jen předvolba (šablona); ředitel pak u každého uživatele zvlášť
-- nastavuje jednotlivá práva v aplikaci (sekce Přístupy) – ukládají se do perms (jsonb).
-- Hodnoty role: 'reditel', 'vedouci', 'skladnik', 'obchodnik', 'ucetni'.
alter table public.access_list
  add column if not exists role text not null default 'skladnik';

alter table public.access_list
  add column if not exists perms jsonb;

-- Ředitel má roli 'reditel' (jeho práva aplikace nikdy nesnižuje).
update public.access_list
set role = 'reditel'
where email = 'stycha@mpack.cz';

-- ============================================================
-- 6) Archiv originálů dodacích listů – soukromý Storage bucket
-- ============================================================
-- Příjemky ukládají originál dodacího listu dodavatele do bucketu "dodaci-listy"
-- (cesta prijemky/<id příjemky>/<soubor>). Čtení/nahrávání jen schválení uživatelé;
-- mazání databázově jen ředitel (aplikace maže soubor jen spolu se smazáním příjemky
-- a jen s právem mazání – jemnější pravidla vynucuje aplikace, viz README).
insert into storage.buckets (id, name, public)
values ('dodaci-listy', 'dodaci-listy', false)
on conflict (id) do nothing;

drop policy if exists "dodaci_listy_select_approved" on storage.objects;
create policy "dodaci_listy_select_approved"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'dodaci-listy' and public.is_approved());

drop policy if exists "dodaci_listy_insert_approved" on storage.objects;
create policy "dodaci_listy_insert_approved"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'dodaci-listy' and public.is_approved());

drop policy if exists "dodaci_listy_update_approved" on storage.objects;
create policy "dodaci_listy_update_approved"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'dodaci-listy' and public.is_approved())
  with check (bucket_id = 'dodaci-listy' and public.is_approved());

drop policy if exists "dodaci_listy_delete_director" on storage.objects;
create policy "dodaci_listy_delete_director"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'dodaci-listy' and (auth.jwt() ->> 'email') = 'stycha@mpack.cz');

-- ============================================================
-- 7) Kmenová data z Raynet CRM (firmy a produkty)
-- ============================================================
-- Plní je stejná synchronizační Edge Function "raynet-sync" (service role obchází RLS).
-- Aplikace tabulky jen čte – a to pouze schválení uživatelé.
create table if not exists public.raynet_companies (
  raynet_id bigint primary key,
  name text,
  role text,
  state text,
  reg_number text,
  tax_number text,
  street text,
  city text,
  zip text,
  country text,
  email text,
  phone text,
  contacts jsonb not null default '[]'::jsonb,
  synced_at timestamptz not null default now()
);

alter table public.raynet_companies enable row level security;

grant select on public.raynet_companies to authenticated;

drop policy if exists "raynet_companies_select_approved" on public.raynet_companies;
create policy "raynet_companies_select_approved"
  on public.raynet_companies for select
  to authenticated
  using (public.is_approved());

create table if not exists public.raynet_products (
  raynet_id bigint primary key,
  code text,
  name text,
  unit text,
  price numeric,
  cost numeric,
  category text,
  synced_at timestamptz not null default now()
);

alter table public.raynet_products enable row level security;

grant select on public.raynet_products to authenticated;

drop policy if exists "raynet_products_select_approved" on public.raynet_products;
create policy "raynet_products_select_approved"
  on public.raynet_products for select
  to authenticated
  using (public.is_approved());
