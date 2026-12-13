-- Profile rows are created server-side (ensureUser); clients must not insert
-- their own row, which could set role = 'commissioner'.
drop policy if exists "users_insert" on public.users;
