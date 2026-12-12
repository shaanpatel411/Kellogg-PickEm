-- League foundation: live scores, weekly entries + tiebreaker, submission
-- history, league settings, demo-league markers, and pick reveal at kickoff.

-- games: ESPN linkage + live score state + total line
alter table public.games
  add column espn_event_id text unique,
  add column home_score int,
  add column away_score int,
  add column period int,
  add column clock text,
  add column over_under numeric;

-- users: league display identity + demo marker
alter table public.users
  add column display_name text,
  add column avatar_color text,
  add column is_demo boolean not null default false;

-- picks: marks generated preview history for real users (wipeable)
alter table public.picks
  add column generated boolean not null default false;

-- One entry per user per week: tiebreaker guess + submission timestamps
create table public.week_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  week_id uuid not null references public.weeks(id) on delete cascade,
  tiebreaker_guess int,
  first_submitted_at timestamptz,
  last_submitted_at timestamptz,
  generated boolean not null default false,
  unique (user_id, week_id)
);

-- Snapshot of a user's card at every submit (powers edit-based stats)
create table public.submission_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  week_id uuid not null references public.weeks(id) on delete cascade,
  submitted_at timestamptz not null,
  picks jsonb not null,
  tiebreaker_guess int,
  generated boolean not null default false
);
create index submission_history_user_week on public.submission_history (user_id, week_id);

-- Single-row league settings (prizes are display-only)
create table public.league_settings (
  id int primary key check (id = 1),
  league_name text not null,
  season_year int not null,
  picks_per_week int not null,
  entry_fee int not null,
  place_prizes jsonb not null,
  weekly_prize int not null
);
insert into public.league_settings
  (id, league_name, season_year, picks_per_week, entry_fee, place_prizes, weekly_prize)
values
  (1, 'Kellogg Pick''Em', 2026, 5, 50, '[1000,650,450,300,200]', 25);

-- Single-row sync bookkeeping (throttles live score refreshes)
create table public.sync_state (
  id int primary key check (id = 1),
  last_scores_sync_at timestamptz
);
insert into public.sync_state (id) values (1);

-- RLS -------------------------------------------------------------------

-- Picks: your own always; everyone's once that game has kicked off
drop policy "picks_select" on public.picks;
create policy "picks_select" on public.picks
  for select to authenticated using (
    user_id = auth.uid()
    or exists (
      select 1 from public.games g
      where g.id = picks.game_id and g.kickoff_time <= now()
    )
  );

alter table public.week_entries enable row level security;
alter table public.submission_history enable row level security;
alter table public.league_settings enable row level security;
alter table public.sync_state enable row level security;

-- Entries/history: your own always; everyone's once the week's first game kicks off
create policy "week_entries_select" on public.week_entries
  for select to authenticated using (
    user_id = auth.uid()
    or exists (
      select 1 from public.weeks w
      where w.id = week_entries.week_id and w.lock_time <= now()
    )
  );
create policy "submission_history_select" on public.submission_history
  for select to authenticated using (
    user_id = auth.uid()
    or exists (
      select 1 from public.weeks w
      where w.id = submission_history.week_id and w.lock_time <= now()
    )
  );
create policy "league_settings_select" on public.league_settings
  for select to authenticated using (true);
-- sync_state: no client policies (server/admin only)
