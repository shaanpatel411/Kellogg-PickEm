-- 008: Scouting Report — line readings, agent run traces, cached reports, alerts.
--
-- Access model:
--   line_snapshots, scout_runs   → service role only (RLS on, no policies)
--   scouting_reports, scout_alert_events → readable by signed-in players
--   scout_alerts                 → each player manages only their own rows

-- Each book's home spread at each tick. Our own line history (no free API has one).
create table if not exists public.line_snapshots (
  id bigint generated always as identity primary key,
  game_id uuid not null references public.games(id) on delete cascade,
  captured_at timestamptz not null,
  book text not null,
  home_spread numeric not null,
  unique (game_id, book, captured_at)
);
create index if not exists line_snapshots_game_time on public.line_snapshots (game_id, captured_at);

-- One row per agent run. This IS the trace: every model turn, tool call and
-- verifier decision, plus tokens and cost.
create table if not exists public.scout_runs (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  trigger text not null check (trigger in ('new_game','line_move','injury_change','news','stale','manual')),
  model text not null,
  status text not null default 'running' check (status in ('running','ok','no_explanation','failed')),
  steps jsonb not null default '[]'::jsonb,
  verifier jsonb not null default '[]'::jsonb,
  error text,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  cost_usd numeric(10,5) not null default 0
);
create index if not exists scout_runs_game_time on public.scout_runs (game_id, started_at desc);

-- The latest report per game — the only thing the screen reads.
create table if not exists public.scouting_reports (
  game_id uuid primary key references public.games(id) on delete cascade,
  run_id uuid references public.scout_runs(id) on delete set null,
  updated_at timestamptz not null default now(),
  status text not null check (status in ('ok','no_explanation')),
  line jsonb not null,
  signals jsonb not null default '[]'::jsonb,
  pull jsonb not null,
  text jsonb not null,
  sources_count int not null default 0,
  inputs jsonb not null default '{}'::jsonb
);

-- "Watch this game" — one row per player per game.
create table if not exists public.scout_alerts (
  user_id uuid not null references public.users(id) on delete cascade,
  game_id uuid not null references public.games(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, game_id)
);

-- A line alert fired for a game (≥0.5 move or key-number crossing).
-- Players see events for games they watch.
create table if not exists public.scout_alert_events (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  created_at timestamptz not null default now(),
  message text not null
);
create index if not exists scout_alert_events_game_time on public.scout_alert_events (game_id, created_at desc);

alter table public.line_snapshots enable row level security;
alter table public.scout_runs enable row level security;
alter table public.scouting_reports enable row level security;
alter table public.scout_alerts enable row level security;
alter table public.scout_alert_events enable row level security;

drop policy if exists "scouting_reports_read" on public.scouting_reports;
create policy "scouting_reports_read" on public.scouting_reports
  for select to authenticated using (true);

drop policy if exists "scout_alert_events_read" on public.scout_alert_events;
create policy "scout_alert_events_read" on public.scout_alert_events
  for select to authenticated using (true);

drop policy if exists "scout_alerts_own_read" on public.scout_alerts;
create policy "scout_alerts_own_read" on public.scout_alerts
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "scout_alerts_own_insert" on public.scout_alerts;
create policy "scout_alerts_own_insert" on public.scout_alerts
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "scout_alerts_own_delete" on public.scout_alerts;
create policy "scout_alerts_own_delete" on public.scout_alerts
  for delete to authenticated using (user_id = auth.uid());

revoke all on public.line_snapshots from anon, authenticated;
revoke all on public.scout_runs from anon, authenticated;
revoke all on public.scouting_reports from anon;
revoke all on public.scout_alert_events from anon;
revoke all on public.scout_alerts from anon;
grant select on public.scouting_reports to authenticated;
grant select on public.scout_alert_events to authenticated;
grant select, insert, delete on public.scout_alerts to authenticated;
