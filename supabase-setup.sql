-- M-PACK SKLAD – nastavení sdíleného cloudového úložiště (Supabase / PostgreSQL)
-- Spusťte jednorázově v Supabase Dashboardu: SQL Editor → New query → vložte celý obsah → Run.
-- Aplikace ukládá celý svůj stav jako jeden JSON dokument do tabulky public.app_state (řádek id = 1).
-- Přístup mají pouze přihlášení uživatelé (role authenticated). Anonymní přístup je zakázán.

create table if not exists public.app_state (
  id int primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by text
);

alter table public.app_state enable row level security;

-- Oprávnění na úrovni tabulky (RLS politiky samy o sobě nestačí).
grant select, insert, update on public.app_state to authenticated;

-- Jedna firma = všichni přihlášení uživatelé sdílejí společný stav (řádek id = 1).
drop policy if exists "app_state_select_authenticated" on public.app_state;
create policy "app_state_select_authenticated"
  on public.app_state for select
  to authenticated
  using (true);

drop policy if exists "app_state_insert_authenticated" on public.app_state;
create policy "app_state_insert_authenticated"
  on public.app_state for insert
  to authenticated
  with check (true);

drop policy if exists "app_state_update_authenticated" on public.app_state;
create policy "app_state_update_authenticated"
  on public.app_state for update
  to authenticated
  using (true)
  with check (true);

-- Výchozí (prázdný) sdílený stav. Pokud řádek už existuje, nic se nepřepíše.
insert into public.app_state (id, data)
values (1, '{}'::jsonb)
on conflict (id) do nothing;
