-- Page & Pause Supabase Schema (Email/Password Auth + Strict RLS)
-- Apply this in the Supabase SQL Editor for project: page-pause (rhorznpzvnxzuasufcdb)

-- 1. Shared updated_at trigger helper (SECURITY INVOKER + fixed search_path)
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 2. Reading profile & Reading DNA (one row per authenticated user)
create table if not exists public.user_reading_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  answers jsonb not null default '[]'::jsonb,
  profile_complete boolean not null default false,
  interest_tags jsonb not null default '[]'::jsonb,
  portrait_note text not null default '',
  portrait_title text,
  reading_style text,
  first_step text,
  search_queries jsonb not null default '[]'::jsonb,
  portrait_generated_by_ai boolean not null default false,
  reading_dna jsonb,
  current_book_id text not null default 'braiding-sweetgrass',
  reading_progress integer not null default 0 check (reading_progress >= 0 and reading_progress <= 100),
  daily_goal_minutes integer not null default 10 check (daily_goal_minutes >= 5 and daily_goal_minutes <= 180),
  daily_minutes integer not null default 0 check (daily_minutes >= 0),
  day_key text not null default '',
  reminders_enabled boolean not null default false,
  warm_mode boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists set_updated_at_user_reading_profiles on public.user_reading_profiles;
create trigger set_updated_at_user_reading_profiles
  before update on public.user_reading_profiles
  for each row execute function public.handle_updated_at();

-- 3. Saved library books & reading status
create table if not exists public.library_books (
  user_id uuid not null references auth.users(id) on delete cascade,
  book_id text not null,
  status text not null default 'want_to_read' check (status in ('want_to_read', 'reading', 'paused', 'finished')),
  book_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, book_id)
);

create index if not exists idx_library_books_user_id on public.library_books(user_id);

drop trigger if exists set_updated_at_library_books on public.library_books;
create trigger set_updated_at_library_books
  before update on public.library_books
  for each row execute function public.handle_updated_at();

-- 4. Reading timer sessions
create table if not exists public.reading_sessions (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  book_id text not null,
  minutes integer not null check (minutes > 0),
  created_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, id)
);

create index if not exists idx_reading_sessions_user_created on public.reading_sessions(user_id, created_at desc);

-- 5. Reflections & spaced-repetition active recall
create table if not exists public.reflections (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  text text not null,
  book_id text,
  recall_questions jsonb,
  real_life_prompt text,
  recall_model text,
  review_interval_days integer,
  next_review_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, id)
);

create index if not exists idx_reflections_user_created on public.reflections(user_id, created_at desc);

drop trigger if exists set_updated_at_reflections on public.reflections;
create trigger set_updated_at_reflections
  before update on public.reflections
  for each row execute function public.handle_updated_at();

-- 6. Book Audition structured feedback
create table if not exists public.audition_feedback (
  user_id uuid not null references auth.users(id) on delete cascade,
  book_id text not null,
  reaction text not null default '',
  topic_fit text check (topic_fit is null or topic_fit in ('match', 'neutral', 'mismatch')),
  style_fit text check (style_fit is null or style_fit in ('match', 'neutral', 'mismatch')),
  difficulty_fit text check (difficulty_fit is null or difficulty_fit in ('too_easy', 'just_right', 'too_hard')),
  note text,
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, book_id)
);

create index if not exists idx_audition_feedback_user_id on public.audition_feedback(user_id);

drop trigger if exists set_updated_at_audition_feedback on public.audition_feedback;
create trigger set_updated_at_audition_feedback
  before update on public.audition_feedback
  for each row execute function public.handle_updated_at();

-- 7. Knowledge-to-Action practical reading experiments
create table if not exists public.action_tasks (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  source_book text not null default '',
  why_it_matters text not null default '',
  timeframe text not null default 'This week',
  effort text not null default 'small' check (effort in ('tiny', 'small', 'focused')),
  done boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, id)
);

create index if not exists idx_action_tasks_user_created on public.action_tasks(user_id, created_at desc);

drop trigger if exists set_updated_at_action_tasks on public.action_tasks;
create trigger set_updated_at_action_tasks
  before update on public.action_tasks
  for each row execute function public.handle_updated_at();

-- 8. Explicit grants & revokes (authenticated only; anon has no access)
revoke all on public.user_reading_profiles from anon, public;
revoke all on public.library_books from anon, public;
revoke all on public.reading_sessions from anon, public;
revoke all on public.reflections from anon, public;
revoke all on public.audition_feedback from anon, public;
revoke all on public.action_tasks from anon, public;

grant select, insert, update, delete on public.user_reading_profiles to authenticated;
grant select, insert, update, delete on public.library_books to authenticated;
grant select, insert, update, delete on public.reading_sessions to authenticated;
grant select, insert, update, delete on public.reflections to authenticated;
grant select, insert, update, delete on public.audition_feedback to authenticated;
grant select, insert, update, delete on public.action_tasks to authenticated;

-- 9. Enable Row Level Security on every table
alter table public.user_reading_profiles enable row level security;
alter table public.library_books enable row level security;
alter table public.reading_sessions enable row level security;
alter table public.reflections enable row level security;
alter table public.audition_feedback enable row level security;
alter table public.action_tasks enable row level security;

-- 10. Strict owner-only RLS policies (TO authenticated + (select auth.uid()) = user_id)
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'user_reading_profiles',
    'library_books',
    'reading_sessions',
    'reflections',
    'audition_feedback',
    'action_tasks'
  ]
  loop
    execute format('drop policy if exists "%s_select_own" on public.%I', tbl, tbl);
    execute format('drop policy if exists "%s_insert_own" on public.%I', tbl, tbl);
    execute format('drop policy if exists "%s_update_own" on public.%I', tbl, tbl);
    execute format('drop policy if exists "%s_delete_own" on public.%I', tbl, tbl);

    execute format(
      'create policy "%s_select_own" on public.%I for select to authenticated using ((select auth.uid()) = user_id)',
      tbl, tbl
    );
    execute format(
      'create policy "%s_insert_own" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)',
      tbl, tbl
    );
    execute format(
      'create policy "%s_update_own" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      tbl, tbl
    );
    execute format(
      'create policy "%s_delete_own" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)',
      tbl, tbl
    );
  end loop;
end;
$$;
