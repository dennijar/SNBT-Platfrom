create or replace function public.list_tryouts()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_result jsonb;
begin
  v_user_id := auth.uid();
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', t.id,
        'title', t.title,
        'description', t.description,
        'subtests', coalesce((
          select jsonb_agg(
            jsonb_build_object(
              'id', s.id,
              'name', s.name,
              'durationSeconds', s.duration_seconds,
              'questionCount', (select count(*)::int from public.questions q where q.subtest_id = s.id and q.is_active = true),
              'position', s.position
            ) order by s.position
          )
          from public.subtests s
          where s.tryout_id = t.id
        ), '[]'::jsonb)
      ) order by t.created_at
    ),
    '[]'::jsonb
  )
  into v_result
  from public.tryouts t
  where t.is_published = true;

  return v_result;
end;
$$;

create or replace function public.verify_access_token(p_tryout_id uuid, p_token_hash text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
begin
  v_user_id := auth.uid();
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;

  return exists (
    select 1
    from public.access_tokens at
    where at.tryout_id = p_tryout_id
      and at.token_hash = p_token_hash
      and at.is_active = true
      and at.expires_at > now()
      and at.used_count < at.max_uses
  );
end;
$$;

create or replace function public.start_attempt(
  p_tryout_id uuid,
  p_subtest_id uuid,
  p_token_hash text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_token public.access_tokens%rowtype;
  v_subtest public.subtests%rowtype;
  v_attempt_id uuid;
  v_question_count integer;
  v_started_at timestamptz := now();
  v_ends_at timestamptz;
begin
  v_user_id := auth.uid();
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;

  perform 1 from public.tryouts t where t.id = p_tryout_id and t.is_published = true;
  if not found then raise exception 'TRYOUT_NOT_FOUND'; end if;

  select * into v_subtest
  from public.subtests s
  where s.id = p_subtest_id and s.tryout_id = p_tryout_id;
  if not found then raise exception 'SUBTEST_NOT_FOUND'; end if;

  select count(*)::int into v_question_count
  from public.questions q
  where q.subtest_id = p_subtest_id and q.is_active = true;
  if v_question_count = 0 then raise exception 'NO_QUESTIONS'; end if;

  select * into v_token
  from public.access_tokens at
  where at.tryout_id = p_tryout_id
    and at.token_hash = p_token_hash
  for update;
  if not found then raise exception 'INVALID_TOKEN'; end if;
  if not v_token.is_active or v_token.expires_at <= v_started_at or v_token.used_count >= v_token.max_uses then
    raise exception 'INVALID_TOKEN';
  end if;

  v_ends_at := v_started_at + (v_subtest.duration_seconds * interval '1 second');

  insert into public.attempts (
    user_id, tryout_id, subtest_id, access_token_id,
    started_at, ends_at, total_questions
  ) values (
    v_user_id, p_tryout_id, p_subtest_id, v_token.id,
    v_started_at, v_ends_at, v_question_count
  )
  returning id into v_attempt_id;

  update public.access_tokens at
  set used_count = at.used_count + 1
  where at.id = v_token.id;

  return jsonb_build_object(
    'attemptId', v_attempt_id,
    'endsAt', v_ends_at,
    'serverTime', v_started_at
  );
end;
$$;

create or replace function public.save_answer(
  p_attempt_id uuid,
  p_question_id uuid,
  p_selected_option integer
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_attempt public.attempts%rowtype;
begin
  v_user_id := auth.uid();
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;

  select * into v_attempt
  from public.attempts a
  where a.id = p_attempt_id and a.user_id = v_user_id
  for update;
  if not found then raise exception 'ATTEMPT_NOT_FOUND'; end if;
  if v_attempt.status = 'submitted' then raise exception 'ATTEMPT_ALREADY_SUBMITTED'; end if;
  if v_attempt.ends_at <= now() then raise exception 'ATTEMPT_EXPIRED'; end if;

  perform 1
  from public.questions q
  where q.id = p_question_id
    and q.subtest_id = v_attempt.subtest_id
    and q.is_active = true
    and p_selected_option >= 0
    and p_selected_option < jsonb_array_length(q.options);
  if not found then raise exception 'INVALID_ANSWER'; end if;

  insert into public.answers (attempt_id, question_id, selected_option, answered_at)
  values (p_attempt_id, p_question_id, p_selected_option, now())
  on conflict (attempt_id, question_id)
  do update set selected_option = excluded.selected_option, answered_at = excluded.answered_at;
end;
$$;

create or replace function public.build_attempt_result(p_attempt_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_attempt public.attempts%rowtype;
  v_tryout_title text;
  v_subtest_name text;
  v_answers jsonb;
  v_questions jsonb;
begin
  v_user_id := auth.uid();
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;

  select * into v_attempt
  from public.attempts a
  where a.id = p_attempt_id and a.user_id = v_user_id;
  if not found then raise exception 'ATTEMPT_NOT_FOUND'; end if;
  if v_attempt.status <> 'submitted' or v_attempt.submitted_at is null then
    raise exception 'ATTEMPT_IN_PROGRESS';
  end if;

  select t.title, s.name into v_tryout_title, v_subtest_name
  from public.tryouts t
  join public.subtests s on s.tryout_id = t.id
  where t.id = v_attempt.tryout_id and s.id = v_attempt.subtest_id;

  select coalesce(jsonb_object_agg(a.question_id::text, a.selected_option), '{}'::jsonb)
  into v_answers
  from public.answers a
  where a.attempt_id = p_attempt_id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', q.id,
        'prompt', q.prompt,
        'options', q.options,
        'difficulty', q.difficulty,
        'position', q.position,
        'correctOption', q.correct_option,
        'solutionSteps', q.solution_steps,
        'tip', q.tip
      ) order by q.position
    ),
    '[]'::jsonb
  )
  into v_questions
  from public.questions q
  where q.subtest_id = v_attempt.subtest_id and q.is_active = true;

  return jsonb_build_object(
    'attemptId', v_attempt.id,
    'tryoutId', v_attempt.tryout_id,
    'tryoutTitle', v_tryout_title,
    'subtestId', v_attempt.subtest_id,
    'subtestName', v_subtest_name,
    'status', 'submitted',
    'startedAt', v_attempt.started_at,
    'endsAt', v_attempt.ends_at,
    'submittedAt', v_attempt.submitted_at,
    'score', v_attempt.score,
    'correctCount', v_attempt.correct_count,
    'totalQuestions', v_attempt.total_questions,
    'durationSeconds', greatest(
      0,
      floor(extract(epoch from (least(v_attempt.submitted_at, v_attempt.ends_at) - v_attempt.started_at)))::int
    ),
    'answers', v_answers,
    'questions', v_questions
  );
end;
$$;

create or replace function public.submit_attempt(p_attempt_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_attempt public.attempts%rowtype;
  v_total integer;
  v_correct integer;
  v_score integer;
begin
  v_user_id := auth.uid();
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;

  select * into v_attempt
  from public.attempts a
  where a.id = p_attempt_id and a.user_id = v_user_id
  for update;
  if not found then raise exception 'ATTEMPT_NOT_FOUND'; end if;
  if v_attempt.status = 'submitted' then
    return public.build_attempt_result(p_attempt_id);
  end if;

  select
    count(*)::int,
    count(*) filter (where a.selected_option = q.correct_option)::int
  into v_total, v_correct
  from public.questions q
  left join public.answers a
    on a.question_id = q.id and a.attempt_id = p_attempt_id
  where q.subtest_id = v_attempt.subtest_id and q.is_active = true;

  v_score := case
    when v_total = 0 then 0
    else round((v_correct::numeric / v_total::numeric) * 100)::int
  end;

  update public.attempts a
  set
    status = 'submitted',
    submitted_at = now(),
    total_questions = v_total,
    correct_count = v_correct,
    score = v_score
  where a.id = p_attempt_id;

  return public.build_attempt_result(p_attempt_id);
end;
$$;

create or replace function public.get_attempt_questions(p_attempt_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_attempt public.attempts%rowtype;
  v_tryout_title text;
  v_subtest_name text;
  v_answers jsonb;
  v_questions jsonb;
begin
  v_user_id := auth.uid();
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;

  select * into v_attempt
  from public.attempts a
  where a.id = p_attempt_id and a.user_id = v_user_id;
  if not found then raise exception 'ATTEMPT_NOT_FOUND'; end if;
  if v_attempt.status = 'submitted' then raise exception 'ATTEMPT_ALREADY_SUBMITTED'; end if;
  if v_attempt.ends_at <= now() then raise exception 'ATTEMPT_EXPIRED'; end if;

  select t.title, s.name into v_tryout_title, v_subtest_name
  from public.tryouts t
  join public.subtests s on s.tryout_id = t.id
  where t.id = v_attempt.tryout_id and s.id = v_attempt.subtest_id;

  select coalesce(jsonb_object_agg(a.question_id::text, a.selected_option), '{}'::jsonb)
  into v_answers
  from public.answers a
  where a.attempt_id = p_attempt_id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', q.id,
        'prompt', q.prompt,
        'options', q.options,
        'difficulty', q.difficulty,
        'position', q.position
      ) order by q.position
    ),
    '[]'::jsonb
  )
  into v_questions
  from public.questions q
  where q.subtest_id = v_attempt.subtest_id and q.is_active = true;

  return jsonb_build_object(
    'attemptId', v_attempt.id,
    'tryoutTitle', v_tryout_title,
    'subtestName', v_subtest_name,
    'startedAt', v_attempt.started_at,
    'endsAt', v_attempt.ends_at,
    'serverTime', now(),
    'questions', v_questions,
    'answers', v_answers
  );
end;
$$;

create or replace function public.get_attempt_result(p_attempt_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_attempt public.attempts%rowtype;
begin
  v_user_id := auth.uid();
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;

  select * into v_attempt
  from public.attempts a
  where a.id = p_attempt_id and a.user_id = v_user_id;
  if not found then raise exception 'ATTEMPT_NOT_FOUND'; end if;

  if v_attempt.status = 'in_progress' and v_attempt.ends_at <= now() then
    return public.submit_attempt(p_attempt_id);
  end if;
  if v_attempt.status = 'in_progress' then raise exception 'ATTEMPT_IN_PROGRESS'; end if;

  return public.build_attempt_result(p_attempt_id);
end;
$$;

create or replace function public.list_attempts(p_page integer, p_page_size integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_total integer;
  v_items jsonb;
begin
  v_user_id := auth.uid();
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;
  if p_page < 1 or p_page_size < 1 or p_page_size > 50 then
    raise exception 'INVALID_PAGINATION';
  end if;

  select count(*)::int into v_total
  from public.attempts a
  where a.user_id = v_user_id and a.status = 'submitted' and a.submitted_at is not null;

  with page_items as (
    select a.id, a.submitted_at, a.score, a.correct_count, a.total_questions, t.title, s.name
    from public.attempts a
    join public.tryouts t on t.id = a.tryout_id
    join public.subtests s on s.id = a.subtest_id
    where a.user_id = v_user_id and a.status = 'submitted' and a.submitted_at is not null
    order by a.submitted_at desc
    limit p_page_size offset (p_page - 1) * p_page_size
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'attemptId', id,
        'tryoutTitle', title,
        'subtestName', name,
        'submittedAt', submitted_at,
        'score', score,
        'correctCount', correct_count,
        'totalQuestions', total_questions
      ) order by submitted_at desc
    ),
    '[]'::jsonb
  )
  into v_items
  from page_items;

  return jsonb_build_object(
    'items', v_items,
    'total', v_total,
    'page', p_page,
    'pageSize', p_page_size,
    'totalPages', ceil(v_total::numeric / p_page_size::numeric)::int
  );
end;
$$;

create or replace function public.get_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_total integer;
  v_average integer;
  v_best integer;
  v_recent jsonb;
begin
  v_user_id := auth.uid();
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;

  select
    count(*)::int,
    round(avg(a.score))::int,
    max(a.score)
  into v_total, v_average, v_best
  from public.attempts a
  where a.user_id = v_user_id and a.status = 'submitted' and a.score is not null;

  with recent_attempts as (
    select a.id, a.submitted_at, a.score, a.correct_count, a.total_questions, t.title, s.name
    from public.attempts a
    join public.tryouts t on t.id = a.tryout_id
    join public.subtests s on s.id = a.subtest_id
    where a.user_id = v_user_id and a.status = 'submitted' and a.submitted_at is not null
    order by a.submitted_at desc
    limit 5
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'attemptId', id,
        'tryoutTitle', title,
        'subtestName', name,
        'submittedAt', submitted_at,
        'score', score,
        'correctCount', correct_count,
        'totalQuestions', total_questions
      ) order by submitted_at desc
    ),
    '[]'::jsonb
  )
  into v_recent
  from recent_attempts;

  return jsonb_build_object(
    'totalAttempts', v_total,
    'averageScore', v_average,
    'bestScore', v_best,
    'recent', v_recent
  );
end;
$$;

create or replace function public.list_questions(
  p_q text,
  p_subtest_id uuid,
  p_difficulty text,
  p_page integer,
  p_page_size integer
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_total integer;
  v_items jsonb;
begin
  v_user_id := auth.uid();
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;
  if p_page < 1 or p_page_size < 1 or p_page_size > 50 then
    raise exception 'INVALID_PAGINATION';
  end if;
  if p_difficulty is not null and p_difficulty not in ('Mudah', 'Sedang', 'Sulit') then
    raise exception 'INVALID_ANSWER';
  end if;

  select count(*)::int into v_total
  from public.questions q
  join public.subtests s on s.id = q.subtest_id
  join public.tryouts t on t.id = s.tryout_id
  where t.is_published = true
    and q.is_active = true
    and (p_subtest_id is null or q.subtest_id = p_subtest_id)
    and (p_difficulty is null or q.difficulty = p_difficulty)
    and (
      nullif(btrim(p_q), '') is null
      or strpos(lower(q.prompt || ' ' || s.name), lower(btrim(p_q))) > 0
    );

  with page_items as (
    select
      q.id, q.prompt, q.options, q.difficulty, q.position,
      t.id as tryout_id, t.title as tryout_title,
      s.id as subtest_id, s.name as subtest_name,
      s.position as subtest_position, q.position as question_position
    from public.questions q
    join public.subtests s on s.id = q.subtest_id
    join public.tryouts t on t.id = s.tryout_id
    where t.is_published = true
      and q.is_active = true
      and (p_subtest_id is null or q.subtest_id = p_subtest_id)
      and (p_difficulty is null or q.difficulty = p_difficulty)
      and (
        nullif(btrim(p_q), '') is null
        or strpos(lower(q.prompt || ' ' || s.name), lower(btrim(p_q))) > 0
      )
    order by t.created_at, s.position, q.position
    limit p_page_size offset (p_page - 1) * p_page_size
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', id,
        'prompt', prompt,
        'options', options,
        'difficulty', difficulty,
        'position', position,
        'tryoutId', tryout_id,
        'tryoutTitle', tryout_title,
        'subtestId', subtest_id,
        'subtestName', subtest_name
      ) order by subtest_position, question_position
    ),
    '[]'::jsonb
  )
  into v_items
  from page_items;

  return jsonb_build_object(
    'items', v_items,
    'total', v_total,
    'page', p_page,
    'pageSize', p_page_size,
    'totalPages', ceil(v_total::numeric / p_page_size::numeric)::int
  );
end;
$$;

revoke all on function public.validate_question_row() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.build_attempt_result(uuid) from public, anon, authenticated;
revoke all on function public.list_tryouts() from public, anon, authenticated;
revoke all on function public.list_questions(text, uuid, text, integer, integer) from public, anon, authenticated;
revoke all on function public.verify_access_token(uuid, text) from public, anon, authenticated;
revoke all on function public.start_attempt(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.save_answer(uuid, uuid, integer) from public, anon, authenticated;
revoke all on function public.submit_attempt(uuid) from public, anon, authenticated;
revoke all on function public.get_attempt_questions(uuid) from public, anon, authenticated;
revoke all on function public.get_attempt_result(uuid) from public, anon, authenticated;
revoke all on function public.list_attempts(integer, integer) from public, anon, authenticated;
revoke all on function public.get_dashboard() from public, anon, authenticated;

grant execute on function public.list_tryouts() to authenticated;
grant execute on function public.list_questions(text, uuid, text, integer, integer) to authenticated;
grant execute on function public.verify_access_token(uuid, text) to authenticated;
grant execute on function public.start_attempt(uuid, uuid, text) to authenticated;
grant execute on function public.save_answer(uuid, uuid, integer) to authenticated;
grant execute on function public.submit_attempt(uuid) to authenticated;
grant execute on function public.get_attempt_questions(uuid) to authenticated;
grant execute on function public.get_attempt_result(uuid) to authenticated;
grant execute on function public.list_attempts(integer, integer) to authenticated;
grant execute on function public.get_dashboard() to authenticated;
