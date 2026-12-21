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
