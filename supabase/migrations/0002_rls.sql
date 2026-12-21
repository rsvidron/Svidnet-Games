-- Row Level Security for Svidnet v2
-- Default: deny-all. We only grant what the app needs.

alter table public.profiles             enable row level security;
alter table public.invites              enable row level security;
alter table public.ranked_lists         enable row level security;
alter table public.ranked_list_items    enable row level security;
alter table public.wrestling_events     enable row level security;
alter table public.wrestling_questions  enable row level security;
alter table public.wrestling_submissions enable row level security;
alter table public.wrestling_answers    enable row level security;
alter table public.wrestling_comments   enable row level security;
alter table public.wrestling_reactions  enable row level security;

-- Helper: is current user an admin?
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  )
$$;

-- ──────────────────────────────────────────────────────────────────────────────
-- Profiles: a signed-in user can see all profiles, edit only their own.
-- ──────────────────────────────────────────────────────────────────────────────
create policy profiles_select on public.profiles
  for select to authenticated using (true);

create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()));
  -- Users may update their own row but not change their own role.

create policy profiles_admin_all on public.profiles
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ──────────────────────────────────────────────────────────────────────────────
-- Invites: only admins read/write (via server, with service role usually).
-- ──────────────────────────────────────────────────────────────────────────────
create policy invites_admin_all on public.invites
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ──────────────────────────────────────────────────────────────────────────────
-- Ranked lists: public lists are visible to everyone signed in.
-- Owner has full control over their own lists.
-- ──────────────────────────────────────────────────────────────────────────────
create policy ranked_lists_select on public.ranked_lists
  for select to authenticated using (is_public or user_id = auth.uid());

create policy ranked_lists_mutate_self on public.ranked_lists
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy ranked_lists_admin_all on public.ranked_lists
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Items follow the list's visibility / ownership.
create policy ranked_list_items_select on public.ranked_list_items
  for select to authenticated using (
    exists (
      select 1 from public.ranked_lists l
      where l.id = list_id and (l.is_public or l.user_id = auth.uid())
    )
  );

create policy ranked_list_items_mutate_self on public.ranked_list_items
  for all to authenticated
  using (
    exists (
      select 1 from public.ranked_lists l
      where l.id = list_id and l.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.ranked_lists l
      where l.id = list_id and l.user_id = auth.uid()
    )
  );

create policy ranked_list_items_admin_all on public.ranked_list_items
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ──────────────────────────────────────────────────────────────────────────────
-- Wrestling events + questions: readable by all signed-in; writable only by admins.
-- ──────────────────────────────────────────────────────────────────────────────
create policy wrestling_events_select on public.wrestling_events
  for select to authenticated using (true);
create policy wrestling_events_admin_all on public.wrestling_events
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy wrestling_questions_select on public.wrestling_questions
  for select to authenticated using (true);
create policy wrestling_questions_admin_all on public.wrestling_questions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Submissions: users can read everyone's submissions after the event locks
-- (so leaderboards work). Before lock, a user can only see their own.
create policy wrestling_submissions_select on public.wrestling_submissions
  for select to authenticated using (
    user_id = auth.uid()
    or exists (
      select 1 from public.wrestling_events e
      where e.id = event_id and e.lock_at is not null and e.lock_at <= now()
    )
    or public.is_admin()
  );

create policy wrestling_submissions_insert_self on public.wrestling_submissions
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.wrestling_events e
      where e.id = event_id
        and (e.lock_at is null or e.lock_at > now())
    )
  );

create policy wrestling_submissions_update_self on public.wrestling_submissions
  for update to authenticated
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.wrestling_events e
      where e.id = event_id and (e.lock_at is null or e.lock_at > now())
    )
  )
  with check (user_id = auth.uid());

create policy wrestling_submissions_admin_all on public.wrestling_submissions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Answers follow submissions.
create policy wrestling_answers_select on public.wrestling_answers
  for select to authenticated using (
    exists (
      select 1 from public.wrestling_submissions s
      where s.id = submission_id and (
        s.user_id = auth.uid()
        or exists (
          select 1 from public.wrestling_events e
          where e.id = s.event_id and e.lock_at is not null and e.lock_at <= now()
        )
      )
    )
    or public.is_admin()
  );

create policy wrestling_answers_mutate_self on public.wrestling_answers
  for all to authenticated
  using (
    exists (
      select 1 from public.wrestling_submissions s
      join public.wrestling_events e on e.id = s.event_id
      where s.id = submission_id
        and s.user_id = auth.uid()
        and (e.lock_at is null or e.lock_at > now())
    )
  )
  with check (
    exists (
      select 1 from public.wrestling_submissions s
      join public.wrestling_events e on e.id = s.event_id
      where s.id = submission_id
        and s.user_id = auth.uid()
        and (e.lock_at is null or e.lock_at > now())
    )
  );

create policy wrestling_answers_admin_all on public.wrestling_answers
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Comments: anyone signed-in reads, author writes their own, admins moderate.
create policy wrestling_comments_select on public.wrestling_comments
  for select to authenticated using (true);
create policy wrestling_comments_insert_self on public.wrestling_comments
  for insert to authenticated with check (user_id = auth.uid());
create policy wrestling_comments_delete_self on public.wrestling_comments
  for delete to authenticated using (user_id = auth.uid());
create policy wrestling_comments_admin_all on public.wrestling_comments
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Reactions: same shape as comments.
create policy wrestling_reactions_select on public.wrestling_reactions
  for select to authenticated using (true);
create policy wrestling_reactions_mutate_self on public.wrestling_reactions
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
create policy wrestling_reactions_admin_all on public.wrestling_reactions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
