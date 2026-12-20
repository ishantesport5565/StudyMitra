-- StudyMitra AI Initial Schema & Row Level Security (Supabase Postgres)
-- Run via Supabase SQL editor or `supabase db push`

create extension if not exists "pgcrypto";

-- 1. PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  full_name text not null default 'Student',
  nickname text not null default 'Learner',
  class_level text not null default 'class_10',
  preferred_language text not null default 'en' check (preferred_language in ('en', 'hi', 'hinglish')),
  exam_goal text not null default '',
  role text not null default 'student' check (role in ('student', 'admin')),
  plan_slug text not null default 'free' check (plan_slug in ('free', 'exam_pass', 'pro_monthly', 'pro_yearly')),
  xp integer not null default 0,
  level integer not null default 1,
  streak_days integer not null default 1,
  last_active_date date not null default current_date,
  leaderboard_opt_in boolean not null default false,
  onboarding_completed boolean not null default false,
  tour_completed boolean not null default false,
  badges jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. PLANS (Editable config & admin overrides)
create table if not exists public.plans (
  slug text primary key,
  name text not null,
  tagline text not null default '',
  price_inr integer not null default 0,
  billing_cycle text not null check (billing_cycle in ('free', 'weekly', 'monthly', 'yearly')),
  limits_json jsonb not null,
  features_json jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

-- 3. SUBSCRIPTIONS
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_slug text not null references public.plans(slug),
  status text not null check (status in ('active', 'cancelled', 'expired', 'pending')),
  razorpay_order_id text,
  razorpay_payment_id text,
  razorpay_subscription_id text,
  amount_inr integer not null default 0,
  current_period_start timestamptz not null default now(),
  current_period_end timestamptz not null,
  created_at timestamptz not null default now()
);

-- 4. SUBJECTS
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null default '',
  class_level text not null default 'class_10',
  exam_goal text not null default '',
  accent_color text not null default '#4F46E5',
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

-- 5. DOCUMENTS & PAGES & JOBS
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  file_name text not null,
  file_type text not null check (file_type in ('pdf', 'image')),
  mime_type text not null,
  file_size_bytes bigint not null,
  storage_path text not null,
  status text not null default 'pending' check (status in ('pending', 'processing', 'ready', 'failed')),
  page_count integer not null default 0,
  error_message text,
  created_at timestamptz not null default now()
);

create table if not exists public.document_pages (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  page_number integer not null,
  extracted_text text not null default '',
  has_diagrams boolean not null default false,
  has_formulas boolean not null default false,
  language_detected text not null default 'en'
);

create table if not exists public.document_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  document_ids jsonb not null default '[]'::jsonb,
  stage text not null default 'queued' check (stage in ('queued', 'reading', 'understanding', 'structuring', 'preparing', 'completed', 'failed')),
  progress_pct integer not null default 0,
  message text not null default '',
  error_message text,
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

-- 6. SYLLABUS: CHAPTERS & TOPICS
create table if not exists public.chapters (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  summary text not null default '',
  order_index integer not null default 0
);

create table if not exists public.topics (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  subtopics_json jsonb not null default '[]'::jsonb,
  source_pages_json jsonb not null default '[]'::jsonb,
  weightage integer not null default 5 check (weightage between 1 and 10),
  order_index integer not null default 0,
  is_completed boolean not null default false
);

-- 7. TOPIC CONTENT CACHE (per topic + language)
create table if not exists public.topic_content (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.topics(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  language text not null check (language in ('en', 'hi', 'hinglish')),
  why_it_matters text not null default '',
  learn_json jsonb not null default '[]'::jsonb,
  key_terms_json jsonb not null default '[]'::jsonb,
  diagrams_json jsonb not null default '[]'::jsonb,
  summary_json jsonb not null default '{}'::jsonb,
  grounding_notice text,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  unique(topic_id, language)
);

-- 8. QUESTION BANK & QUIZZES & GAMES
create table if not exists public.question_bank (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.topics(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  language text not null check (language in ('en', 'hi', 'hinglish')),
  q_type text not null check (q_type in ('mcq', 'tf', 'fill', 'match', 'short', 'long', 'case')),
  difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  marks integer not null default 1,
  prompt text not null,
  options_json jsonb,
  match_pairs_json jsonb,
  correct_answer_text text not null,
  hint text,
  explanation text not null default '',
  rubric_json jsonb,
  model_answer text,
  source_page integer,
  created_at timestamptz not null default now()
);

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  topic_id uuid references public.topics(id) on delete set null,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  scope text not null check (scope in ('topic', 'chapter', 'subject')),
  language text not null check (language in ('en', 'hi', 'hinglish')),
  difficulty text not null default 'medium',
  score integer not null,
  total integer not null,
  wrong_question_ids jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  game_type text not null check (game_type in ('flashcards', 'match_pairs', 'word_scramble', 'tf_blitz', 'sequence_builder', 'boss_battle')),
  score integer not null,
  max_score integer not null,
  stars integer not null check (stars between 1 and 3),
  weak_terms_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 9. QUICK EXAMS, ATTEMPTS & ANSWERS
create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  topic_id uuid references public.topics(id) on delete set null,
  chapter_ids_json jsonb not null default '[]'::jsonb,
  exam_type text not null check (exam_type in ('topic_20', 'chapter_20', 'full_80')),
  language text not null check (language in ('en', 'hi', 'hinglish')),
  duration_minutes integer not null,
  total_marks integer not null,
  paper_json jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  exam_type text not null,
  language text not null,
  status text not null check (status in ('in_progress', 'graded')),
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  time_taken_sec integer not null default 0,
  total_score numeric(6,2) not null default 0,
  total_marks integer not null,
  section_scores_json jsonb not null default '[]'::jsonb,
  topic_breakdown_json jsonb not null default '[]'::jsonb,
  weak_topic_ids_json jsonb not null default '[]'::jsonb,
  answers_json jsonb not null default '[]'::jsonb
);

create table if not exists public.exam_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.exam_attempts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  question_id text not null,
  section_code text not null,
  topic_id uuid,
  max_marks integer not null,
  student_answer_text text not null default '',
  handwritten_image_path text,
  marks_awarded numeric(5,2) not null default 0,
  ai_feedback_json jsonb not null default '{}'::jsonb
);

-- 10. PROGRESS, GAMIFICATION, USAGE, REPORTS & AUDIT
create table if not exists public.progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete cascade,
  completed boolean not null default false,
  mastery_score integer not null default 0,
  needs_revision boolean not null default false,
  weak_concepts_json jsonb not null default '[]'::jsonb,
  last_studied_at timestamptz not null default now(),
  unique(user_id, topic_id)
);

create table if not exists public.xp_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  event_type text not null,
  xp_delta integer not null,
  badge_code text,
  meta_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  action text not null,
  model text not null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  estimated_cost_inr numeric(10,4) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_type text not null,
  item_id text not null,
  reason text not null,
  status text not null default 'open' check (status in ('open', 'reviewed', 'resolved')),
  created_at timestamptz not null default now()
);

create table if not exists public.admin_audit (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid not null references public.profiles(id) on delete cascade,
  action text not null,
  target_type text not null,
  target_id text not null,
  details_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- INDEXES
create index if not exists idx_subjects_user on public.subjects(user_id);
create index if not exists idx_documents_subject on public.documents(subject_id, user_id);
create index if not exists idx_chapters_subject on public.chapters(subject_id, order_index);
create index if not exists idx_topics_chapter on public.topics(chapter_id, order_index);
create index if not exists idx_topic_content_lookup on public.topic_content(topic_id, language);
create index if not exists idx_question_bank_topic on public.question_bank(topic_id, language, q_type);
create index if not exists idx_usage_logs_user_date on public.usage_logs(user_id, created_at);
create index if not exists idx_exam_attempts_user on public.exam_attempts(user_id, subject_id);

-- AUTO-CREATE PROFILE ON SIGNUP
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, nickname)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', 'Student'),
    coalesce(new.raw_user_meta_data->>'nickname', split_part(coalesce(new.email, 'learner'), '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- HELPER TO CHECK ADMIN ROLE
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

-- ENABLE ROW LEVEL SECURITY EVERYWHERE
alter table public.profiles enable row level security;
alter table public.plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.subjects enable row level security;
alter table public.documents enable row level security;
alter table public.document_pages enable row level security;
alter table public.document_jobs enable row level security;
alter table public.chapters enable row level security;
alter table public.topics enable row level security;
alter table public.topic_content enable row level security;
alter table public.question_bank enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.game_sessions enable row level security;
alter table public.exams enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.exam_answers enable row level security;
alter table public.progress enable row level security;
alter table public.xp_events enable row level security;
alter table public.usage_logs enable row level security;
alter table public.content_reports enable row level security;
alter table public.admin_audit enable row level security;

-- RLS POLICIES (Strict privacy: email & PII never exposed to other users)
create policy "Users view own profile only" on public.profiles
  for select using (auth.uid() = id or public.is_admin());

-- Safe leaderboard projection exposing only non-PII study stats (no email/full_name)
create or replace function public.get_public_leaderboard(limit_count integer default 10)
returns table (
  id uuid,
  nickname text,
  class_level text,
  xp integer,
  level integer,
  streak_days integer
)
language sql
stable
security definer set search_path = public
as $$
  select p.id, p.nickname, p.class_level, p.xp, p.level, p.streak_days
  from public.profiles p
  where p.leaderboard_opt_in = true
  order by p.xp desc
  limit greatest(1, least(limit_count, 50));
$$;
create policy "Users update own profile" on public.profiles
  for update using (auth.uid() = id or public.is_admin());

create policy "Plans readable by everyone" on public.plans for select using (true);
create policy "Admins manage plans" on public.plans for all using (public.is_admin());

create policy "Owner subscriptions" on public.subscriptions
  for all using (auth.uid() = user_id or public.is_admin()) with check (auth.uid() = user_id or public.is_admin());

create policy "Owner subjects" on public.subjects
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Owner documents" on public.documents
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Owner document_pages" on public.document_pages
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Owner document_jobs" on public.document_jobs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Owner chapters" on public.chapters
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Owner topics" on public.topics
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Owner topic_content" on public.topic_content
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Owner question_bank" on public.question_bank
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Owner quiz_attempts" on public.quiz_attempts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Owner game_sessions" on public.game_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Owner exams" on public.exams
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Owner exam_attempts" on public.exam_attempts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Owner exam_answers" on public.exam_answers
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Owner progress" on public.progress
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Owner xp_events" on public.xp_events
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Owner usage_logs select" on public.usage_logs
  for select using (auth.uid() = user_id or public.is_admin());
create policy "Owner content_reports" on public.content_reports
  for all using (auth.uid() = user_id or public.is_admin()) with check (auth.uid() = user_id);
create policy "Admins manage audit" on public.admin_audit
  for all using (public.is_admin());

-- STORAGE BUCKETS (private buckets, owner path prefix `<user_id>/...`)
insert into storage.buckets (id, name, public)
values ('study-materials', 'study-materials', false),
       ('answer-sheets', 'answer-sheets', false)
on conflict (id) do nothing;

create policy "Users manage own study materials" on storage.objects
  for all using (bucket_id = 'study-materials' and auth.uid()::text = (storage.foldername(name))[1])
  with check (bucket_id = 'study-materials' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Users manage own answer sheets" on storage.objects
  for all using (bucket_id = 'answer-sheets' and auth.uid()::text = (storage.foldername(name))[1])
  with check (bucket_id = 'answer-sheets' and auth.uid()::text = (storage.foldername(name))[1]);

-- FRIENDSHIPS, STUDY SQUADS & EXAM COMPETITION ROOMS
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  friend_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'accepted' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  unique(user_id, friend_id)
);

create table if not exists public.study_squads (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  goal text not null default '',
  creator_id uuid not null references public.profiles(id) on delete cascade,
  member_ids uuid[] not null default '{}',
  focus_timer jsonb not null default '{"running":false,"durationMinutes":25}'::jsonb,
  nudges jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.exam_rooms (
  id uuid primary key default gen_random_uuid(),
  room_code text not null unique,
  title text not null,
  host_user_id uuid not null references public.profiles(id) on delete cascade,
  host_nickname text not null,
  subject_title text not null,
  squad_id uuid references public.study_squads(id) on delete set null,
  paper_json jsonb not null,
  entries_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.friendships enable row level security;
alter table public.study_squads enable row level security;
alter table public.exam_rooms enable row level security;

create policy "Users manage own friendships" on public.friendships
  for all using (auth.uid() = user_id or auth.uid() = friend_id)
  with check (auth.uid() = user_id);

create policy "Squad members view and update squads" on public.study_squads
  for all using (auth.uid() = creator_id or auth.uid() = any(member_ids))
  with check (auth.uid() = creator_id or auth.uid() = any(member_ids));

create policy "Authenticated users participate in exam rooms" on public.exam_rooms
  for all using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- PUBLIC SHAREABLE QUIZ CHALLENGES
create table if not exists public.shared_challenges (
  id text primary key,
  creator_user_id uuid references public.profiles(id) on delete set null,
  creator_nickname text not null,
  creator_score integer not null default 0,
  total_questions integer not null default 1,
  topic_title text not null,
  language text not null check (language in ('en', 'hi', 'hinglish')),
  questions_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.shared_challenges enable row level security;

create policy "Anyone can view shared quiz challenges" on public.shared_challenges
  for select using (true);

create policy "Authenticated users can create shared challenges" on public.shared_challenges
  for insert with check (auth.role() = 'authenticated');
