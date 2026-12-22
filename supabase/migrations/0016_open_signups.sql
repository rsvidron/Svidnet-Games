-- Open signups. The original handle_new_user() gated every new
-- auth.users row against the public.invites allowlist and raised
-- signup_not_allowed if the email wasn't on it — which Supabase's
-- auth server surfaces as the generic "Database error saving new
-- user". Access is now controlled by profile columns (role,
-- can_request_plex, can_manual_search, wrestling_email_opt_in),
-- not an allowlist, so the gate just blocks real sign-ups.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(
      new.raw_user_meta_data->>'display_name',
      split_part(new.email, '@', 1)
    )
  );
  return new;
end $$;
