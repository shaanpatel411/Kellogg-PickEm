-- League chat, announcements, and account preferences.

alter table public.users add column reminders_enabled boolean not null default true;

create table public.league_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete cascade, -- null = Pick'Em Bot
  kind text not null default 'user' check (kind in ('user', 'lines_published', 'week_final', 'weekly_recap')),
  week_id uuid references public.weeks(id) on delete cascade,
  parent_id uuid references public.league_messages(id) on delete cascade,
  body text not null,
  payload jsonb,
  created_at timestamptz not null default now()
);
create index league_messages_created on public.league_messages (created_at);
create index league_messages_parent on public.league_messages (parent_id);
create unique index league_messages_bot_once on public.league_messages (kind, week_id) where kind <> 'user';

create table public.message_reactions (
  message_id uuid not null references public.league_messages(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table public.announcement_reactions (
  announcement_id uuid not null references public.announcements(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  emoji text not null,
  primary key (announcement_id, user_id, emoji)
);

create table public.announcement_comments (
  id uuid primary key default gen_random_uuid(),
  announcement_id uuid not null references public.announcements(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

alter table public.league_messages enable row level security;
alter table public.message_reactions enable row level security;
alter table public.announcements enable row level security;
alter table public.announcement_reactions enable row level security;
alter table public.announcement_comments enable row level security;

create policy "league_messages_select" on public.league_messages for select to authenticated using (true);
create policy "league_messages_insert" on public.league_messages for insert to authenticated
  with check (user_id = auth.uid() and kind = 'user' and char_length(body) between 1 and 1000);
create policy "league_messages_delete" on public.league_messages for delete to authenticated using (user_id = auth.uid());

create policy "message_reactions_select" on public.message_reactions for select to authenticated using (true);
create policy "message_reactions_insert" on public.message_reactions for insert to authenticated with check (user_id = auth.uid());
create policy "message_reactions_delete" on public.message_reactions for delete to authenticated using (user_id = auth.uid());

create policy "announcements_select" on public.announcements for select to authenticated using (true);
create policy "announcements_insert" on public.announcements for insert to authenticated with check (
  author_id = auth.uid() and exists (select 1 from public.users u where u.id = auth.uid() and u.role = 'commissioner')
);
create policy "announcements_delete" on public.announcements for delete to authenticated using (author_id = auth.uid());

create policy "announcement_reactions_select" on public.announcement_reactions for select to authenticated using (true);
create policy "announcement_reactions_insert" on public.announcement_reactions for insert to authenticated with check (user_id = auth.uid());
create policy "announcement_reactions_delete" on public.announcement_reactions for delete to authenticated using (user_id = auth.uid());

create policy "announcement_comments_select" on public.announcement_comments for select to authenticated using (true);
create policy "announcement_comments_insert" on public.announcement_comments for insert to authenticated
  with check (user_id = auth.uid() and char_length(body) between 1 and 1000);
create policy "announcement_comments_delete" on public.announcement_comments for delete to authenticated using (user_id = auth.uid());

-- Players may only edit their own display fields — never role, email or is_demo.
revoke update on public.users from authenticated;
grant update (name, display_name, avatar_color, reminders_enabled) on public.users to authenticated;
