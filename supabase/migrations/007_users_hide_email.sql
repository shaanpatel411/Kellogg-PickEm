-- Players can see each other's names and avatars, but not email addresses.
revoke select on public.users from authenticated;
grant select (id, name, display_name, avatar_color, is_demo, role, reminders_enabled, created_at) on public.users to authenticated;
