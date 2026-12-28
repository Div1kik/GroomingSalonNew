-- ============================================================================
--  Таблица лидеров мини-игр «Груминг-салон «Лапки и бантики»» (v1.25)
--
--  Проект Supabase: тот же, что у Rock Lab (oybvcejgsooezgdcidnc.supabase.co),
--  но таблица своя — `gs_leaderboard`; рекорды Rock Lab (`rocklab_leaderboard`)
--  и других игр с ней не пересекаются (строки разделены колонкой `game`).
--
--  Как применить: Supabase Dashboard → SQL Editor → New query → вставить весь
--  файл → Run. Скрипт идемпотентный (можно запускать повторно).
--
--  Безопасность:
--   • читать таблицу может кто угодно (только SELECT: её показывает игра);
--   • прямой INSERT/UPDATE запрещён политиками RLS — запись идёт только через
--     функцию gs_submit_score (security definer): она проверяет игру,
--     id игрока, длину ника и диапазон счёта и хранит только максимум игрока;
--     понизить чужой/свой рекорд или записать мусор нельзя.
-- ============================================================================

create table if not exists public.gs_leaderboard (
  game text not null check (game in ('match3', 'tetris')),
  player_id text not null check (char_length(player_id) between 8 and 64),
  name text not null check (char_length(name) between 1 and 24),
  score integer not null check (score >= 0 and score <= 1000000),
  updated_at timestamptz not null default now(),
  primary key (game, player_id)
);
create index if not exists gs_leaderboard_top_idx on public.gs_leaderboard (game, score desc, updated_at asc);

alter table public.gs_leaderboard enable row level security;

-- Чтение — всем клиентам игры (anon), запись — только через функцию ниже
drop policy if exists "gs_leaderboard_read" on public.gs_leaderboard;
create policy "gs_leaderboard_read" on public.gs_leaderboard
  for select using (true);

grant select on public.gs_leaderboard to anon, authenticated;

-- Отправка рекорда: хранит максимум игрока; имя обновляется на последнее введённое
create or replace function public.gs_submit_score(
  p_game text,
  p_player_id text,
  p_name text,
  p_score integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  if p_game is null or p_game not in ('match3', 'tetris') then
    return;
  end if;
  if p_player_id is null or char_length(p_player_id) < 8 or char_length(p_player_id) > 64 then
    return;
  end if;
  if p_score is null or p_score < 1 or p_score > 1000000 then
    return;
  end if;
  v_name := left(trim(coalesce(p_name, '')), 24);
  if char_length(v_name) < 1 then
    v_name := 'Игрок';
  end if;

  insert into public.gs_leaderboard (game, player_id, name, score, updated_at)
  values (p_game, p_player_id, v_name, p_score, now())
  on conflict (game, player_id) do update
    set score = greatest(public.gs_leaderboard.score, excluded.score),
        name = excluded.name,
        updated_at = now();
end;
$$;

revoke all on function public.gs_submit_score(text, text, text, integer) from public;
grant execute on function public.gs_submit_score(text, text, text, integer) to anon, authenticated;

-- Удаляем тестовые строки, оставшиеся после проверки интеграции (безопасно запускать повторно)
delete from public.gs_leaderboard where player_id like 'gs-test-check-%';

-- Проверка после применения (вернёт пустой список — это нормально):
-- select * from public.gs_leaderboard order by game, score desc limit 10;
