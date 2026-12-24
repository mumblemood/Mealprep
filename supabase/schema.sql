-- Bauküche (früher MealMatrix) – Supabase-Schema für den Multi-Device-Sync
-- Ausführen im Supabase-Dashboard unter "SQL Editor" (einmalig, idempotent).
--
-- Modell: Jede Tabelle speichert den kompletten Datensatz als JSONB (`data`).
-- Alle Geräte mit derselben Sync-Raum-ID (`space_id`, mind. 16 Zeichen, geheim
-- halten!) teilen sich ihre Daten. Die ID wird von der App im HTTP-Header
-- `x-mealmatrix-space` mitgeschickt; Row Level Security lässt nur Zeilen dieses
-- Raums zu. Konflikte: Last-Write-Wins anhand `updated_at` (Client-Zeit);
-- inkrementelles Abrufen über `server_updated_at` (Server-Zeit, robust gegen
-- falsch gehende Geräte-Uhren).

create or replace function public.mealmatrix_space() returns text
language sql stable as $$
  select coalesce(current_setting('request.headers', true)::json ->> 'x-mealmatrix-space', '')
$$;

create or replace function public.mealmatrix_lww() returns trigger
language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null; -- älterer Stand: Update verwerfen
  end if;
  new.server_updated_at := clock_timestamp();
  return new;
end
$$;

do $$
declare
  t text;
begin
  foreach t in array array['prep_items', 'recipes', 'planned_meals', 'shopping_checks', 'stock_batches', 'saved_combos', 'shopping_extras', 'app_settings', 'stock_movements', 'recipe_favorites', 'household_members', 'spice_rack', 'custom_blocks', 'menus', 'pantry_items'] loop
    execute format($f$
      create table if not exists public.%1$I (
        space_id          text        not null check (char_length(space_id) >= 16),
        id                text        not null,
        data              jsonb       not null,
        updated_at        timestamptz not null,
        deleted_at        timestamptz,
        server_updated_at timestamptz not null default clock_timestamp(),
        primary key (space_id, id)
      )$f$, t);
    execute format('create index if not exists %1$I on public.%2$I (space_id, server_updated_at)', t || '_sync_idx', t);
    execute format('alter table public.%I enable row level security', t);

    execute format('drop policy if exists mealmatrix_space_select on public.%I', t);
    execute format('drop policy if exists mealmatrix_space_insert on public.%I', t);
    execute format('drop policy if exists mealmatrix_space_update on public.%I', t);
    execute format($f$create policy mealmatrix_space_select on public.%I for select to anon, authenticated
                     using (space_id = public.mealmatrix_space())$f$, t);
    execute format($f$create policy mealmatrix_space_insert on public.%I for insert to anon, authenticated
                     with check (space_id = public.mealmatrix_space())$f$, t);
    execute format($f$create policy mealmatrix_space_update on public.%I for update to anon, authenticated
                     using (space_id = public.mealmatrix_space())
                     with check (space_id = public.mealmatrix_space())$f$, t);
    -- Kein DELETE: Löschungen laufen als Soft-Delete (deleted_at), damit sie alle Geräte erreichen.

    execute format('drop trigger if exists mealmatrix_lww on public.%I', t);
    execute format('create trigger mealmatrix_lww before insert or update on public.%I for each row execute function public.mealmatrix_lww()', t);

    execute format('grant select, insert, update on public.%I to anon, authenticated', t);
  end loop;
end
$$;

-- Änderungsvorschläge aus der App (Optionen → Vorschlag machen). Kein Sync: Die App
-- darf nur einreichen, nichts lesen. `.github/workflows/collect-suggestions.yml`
-- übernimmt neue Zeilen nach docs/AENDERUNGSVORSCHLAEGE.md und setzt `collected_at`.
create table if not exists public.change_suggestions (
  id           uuid        primary key,
  text         text        not null check (char_length(btrim(text)) between 3 and 2000),
  created_at   timestamptz not null default now(),
  collected_at timestamptz
);
alter table public.change_suggestions enable row level security;
revoke all on public.change_suggestions from anon, authenticated;
grant insert (id, text) on public.change_suggestions to anon, authenticated;
drop policy if exists suggestions_insert on public.change_suggestions;
create policy suggestions_insert on public.change_suggestions for insert to anon, authenticated with check (true);

-- Der Anon-Key ist nicht geheim, deshalb eine Obergrenze gegen Fluten (HTTP 429).
create or replace function public.change_suggestions_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.change_suggestions where created_at > now() - interval '1 hour') >= 30 then
    raise sqlstate 'PT429' using message = 'Zu viele Vorschläge, bitte später erneut versuchen.';
  end if;
  return new;
end
$$;
revoke all on function public.change_suggestions_limit() from public, anon, authenticated;
drop trigger if exists change_suggestions_limit on public.change_suggestions;
create trigger change_suggestions_limit before insert on public.change_suggestions
  for each row execute function public.change_suggestions_limit();
