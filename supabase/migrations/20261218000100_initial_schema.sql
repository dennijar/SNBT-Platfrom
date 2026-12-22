-- IdeaLearn multi-track schema. Token di-hash oleh backend sebelum dikirim ke RPC.
-- Migration hosted Supabase tetap harus dijalankan dan diverifikasi sebelum rilis.

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  created_at timestamptz not null default now()
);

create table public.tryouts (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 3 and 150),
  description text not null default '',
  track text not null default 'snbt' check (track in ('cpns', 'kedinasan', 'snbt')),
  framework_year integer not null check (framework_year between 2000 and 2100),
  source_type text not null default 'original' check (source_type in ('original', 'official', 'external-practice', 'guide')),
  source_name text not null default 'IdeaLearn · soal original',
  source_url text,
  license_note text not null default 'Soal original IdeaLearn untuk development; bukan naskah resmi.',
  license_url text check (license_url is null or license_url ~ '^https://'),
  reference_name text,
  reference_url text,
  official_total_questions integer check (official_total_questions is null or official_total_questions > 0),
  official_duration_seconds integer check (official_duration_seconds is null or official_duration_seconds > 0),
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.subtests (
  id uuid primary key default gen_random_uuid(),
  tryout_id uuid not null references public.tryouts(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 3 and 150),
  duration_seconds integer not null check (duration_seconds between 60 and 21600),
  position integer not null check (position > 0),
  scoring_mode text not null default 'binary' check (scoring_mode in ('binary', 'weighted')),
  points_per_question integer not null default 1 check (points_per_question > 0 and points_per_question <= 5),
  official_question_count integer check (official_question_count is null or official_question_count > 0),
  created_at timestamptz not null default now(),
  unique (tryout_id, position)
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  subtest_id uuid not null references public.subtests(id) on delete cascade,
  source_code text check (source_code is null or source_code ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  prompt text not null check (char_length(trim(prompt)) >= 10),
  options jsonb not null,
  correct_option integer not null check (correct_option >= 0),
  option_scores jsonb,
  difficulty text not null default 'Sedang' check (difficulty in ('Mudah', 'Sedang', 'Sulit')),
  solution_steps jsonb not null default '[]'::jsonb,
  tip text,
  position integer not null check (position > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (subtest_id, position),
  constraint questions_options_shape check (
    jsonb_typeof(options) = 'array'
    and jsonb_array_length(options) between 2 and 6
  ),
  constraint questions_correct_option_range check (
    correct_option < jsonb_array_length(options)
  ),
  constraint questions_solution_shape check (jsonb_typeof(solution_steps) = 'array'),
  constraint questions_option_scores_shape check (
    option_scores is null
    or (
      jsonb_typeof(option_scores) = 'array'
      and jsonb_array_length(option_scores) = jsonb_array_length(options)
    )
  )
);

create unique index questions_unique_prompt_per_subtest
  on public.questions (subtest_id, lower(trim(prompt)));
create index questions_subtest_position_idx on public.questions (subtest_id, position);
create index tryouts_track_published_idx on public.tryouts (track, is_published, created_at);

create table public.access_tokens (
  id uuid primary key default gen_random_uuid(),
  tryout_id uuid not null references public.tryouts(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  max_uses integer not null default 1 check (max_uses > 0),
  used_count integer not null default 0 check (used_count >= 0 and used_count <= max_uses),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index access_tokens_tryout_active_idx on public.access_tokens (tryout_id, is_active, expires_at);

create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tryout_id uuid not null references public.tryouts(id) on delete restrict,
  subtest_id uuid not null references public.subtests(id) on delete restrict,
  access_token_id uuid not null references public.access_tokens(id) on delete restrict,
  status text not null default 'in_progress' check (status in ('in_progress', 'submitted')),
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  submitted_at timestamptz,
  score integer check (score between 0 and 100),
  raw_score integer,
  max_score integer,
  correct_count integer check (correct_count >= 0),
  total_questions integer not null check (total_questions >= 0),
  scoring_mode text not null default 'binary' check (scoring_mode in ('binary', 'weighted')),
  points_per_question integer not null default 1 check (points_per_question > 0 and points_per_question <= 5),
  created_at timestamptz not null default now(),
  constraint attempts_valid_dates check (ends_at > started_at),
  constraint attempts_valid_count check (correct_count is null or correct_count <= total_questions),
  constraint attempts_valid_raw_score check (
    (status = 'in_progress' and raw_score is null and max_score is null)
    or (
      status = 'submitted'
      and raw_score is not null
      and max_score is not null
      and max_score >= 0
      and raw_score >= 0
      and raw_score <= max_score
    )
  ),
  constraint attempts_valid_submission check (
    (status = 'in_progress' and submitted_at is null)
    or (
      status = 'submitted'
      and submitted_at is not null
      and score is not null
      and correct_count is not null
    )
  )
);

create index attempts_user_history_idx on public.attempts (user_id, status, submitted_at desc);
create index attempts_expiry_idx on public.attempts (status, ends_at);

create table public.answers (
  attempt_id uuid not null references public.attempts(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete restrict,
  selected_option integer not null check (selected_option >= 0),
  answered_at timestamptz not null default now(),
  primary key (attempt_id, question_id)
);

create index answers_question_idx on public.answers (question_id);

create table public.learning_resources (
  id text primary key check (id ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  track text not null check (track in ('cpns', 'kedinasan', 'snbt')),
  subtest_key text not null,
  subtest_name text not null,
  title text not null check (char_length(trim(title)) between 3 and 180),
  description text not null default '',
  resource_type text not null check (resource_type in ('original', 'official', 'external-practice', 'guide')),
  framework_year integer check (framework_year is null or framework_year between 2000 and 2100),
  source_name text not null,
  source_url text not null check (source_url ~ '^https://'),
  license_note text not null,
  license_url text check (license_url is null or license_url ~ '^https://'),
  estimated_minutes integer not null check (estimated_minutes > 0),
  position integer not null check (position > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (track, position)
);

create table public.learning_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  resource_id text not null references public.learning_resources(id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, resource_id)
);

create index learning_progress_user_idx on public.learning_progress (user_id, completed_at desc);

create or replace function public.validate_question_row()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  option_count integer;
  distinct_option_count integer;
  v_scoring_mode text;
  v_points integer;
  v_value text;
  v_correct_score integer;
begin
  select count(*), count(distinct lower(btrim(value)))
  into option_count, distinct_option_count
  from jsonb_array_elements_text(new.options) as options(value);

  if option_count <> distinct_option_count then
    raise exception 'DUPLICATE_OPTION';
  end if;

  if new.correct_option < 0 or new.correct_option >= jsonb_array_length(new.options) then
    raise exception 'INVALID_ANSWER';
  end if;

  select s.scoring_mode, s.points_per_question
  into v_scoring_mode, v_points
  from public.subtests s
  where s.id = new.subtest_id;
  if not found then raise exception 'SUBTEST_NOT_FOUND'; end if;

  if v_scoring_mode = 'weighted' then
    if new.option_scores is null or jsonb_typeof(new.option_scores) <> 'array'
      or jsonb_array_length(new.option_scores) <> option_count then
      raise exception 'INVALID_ANSWER';
    end if;
    for v_value in select value from jsonb_array_elements_text(new.option_scores) as scores(value) loop
      if v_value !~ '^[0-9]+$' or v_value::integer < 0 or v_value::integer > v_points then
        raise exception 'INVALID_ANSWER';
      end if;
    end loop;
    v_correct_score := (new.option_scores ->> new.correct_option)::integer;
    if v_correct_score <> v_points then raise exception 'INVALID_ANSWER'; end if;
  elsif new.option_scores is not null then
    raise exception 'INVALID_ANSWER';
  end if;

  return new;
end;
$$;

create trigger questions_validate_before_write
before insert or update on public.questions
for each row execute function public.validate_question_row();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.tryouts enable row level security;
alter table public.subtests enable row level security;
alter table public.questions enable row level security;
alter table public.access_tokens enable row level security;
alter table public.attempts enable row level security;
alter table public.answers enable row level security;
alter table public.learning_resources enable row level security;
alter table public.learning_progress enable row level security;

create policy profiles_select_own on public.profiles
for select to authenticated using (id = auth.uid());

create policy tryouts_select_published on public.tryouts
for select to authenticated using (is_published = true);

create policy subtests_select_published on public.subtests
for select to authenticated using (
  exists (
    select 1 from public.tryouts t
    where t.id = tryout_id and t.is_published = true
  )
);

create policy attempts_select_own on public.attempts
for select to authenticated using (user_id = auth.uid());

create policy answers_select_own on public.answers
for select to authenticated using (
  exists (
    select 1 from public.attempts a
    where a.id = attempt_id and a.user_id = auth.uid()
  )
);

create policy learning_resources_select_active on public.learning_resources
for select to authenticated using (is_active = true);

create policy learning_progress_select_own on public.learning_progress
for select to authenticated using (user_id = auth.uid());

revoke all on table public.profiles, public.tryouts, public.subtests,
  public.questions, public.access_tokens, public.attempts, public.answers,
  public.learning_resources, public.learning_progress
  from anon, authenticated;

grant select on table public.profiles, public.tryouts, public.subtests,
  public.attempts, public.answers, public.learning_resources, public.learning_progress
  to authenticated;

-- Questions dan access_tokens tidak memiliki grant/policy untuk client.
-- Insert/update attempt, jawaban, dan progres hanya dilakukan oleh RPC terkontrol.
