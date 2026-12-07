set local lock_timeout='3s';
set local statement_timeout='30s';
-- APRENDIZAJE-02.7A/B. Dormant private storage; no API, grants, triggers or backfill.
-- Canonical history is unchanged. Future trusted server adapter validates scope,
-- current version, equivalence, authorization and timing before issuing attempts.
create table private.gold_pedagogical_attempts_v1 (
  user_id uuid not null references auth.users(id) on delete cascade,
  attempt_id uuid not null default gen_random_uuid(),
  curriculum text not null check (length(curriculum) between 1 and 100),
  session_id text not null check (length(session_id) between 1 and 200),
  question_id text not null check (length(question_id) between 1 and 200),
  opposition_id uuid not null,
  objective_id text not null check (length(objective_id) between 1 and 200),
  map_version text not null check (length(map_version) between 1 and 100),
  scope_version text not null check (length(scope_version) between 1 and 100),
  source_version_id uuid not null,
  item_revision_id text not null check (length(item_revision_id) between 1 and 200),
  independence_key text not null check (length(independence_key) between 1 and 200),
  operation text not null check (operation in ('reconocimiento','comprension','contraste','aplicacion')),
  purpose text not null check (purpose in ('practice','transfer','retention')),
  issued_at timestamptz not null default clock_timestamp() check (isfinite(issued_at)),
  expires_at timestamptz not null check (isfinite(expires_at) and expires_at > issued_at),
  primary key(user_id,attempt_id),
  unique(user_id,attempt_id,curriculum,session_id,question_id),
  unique(user_id,attempt_id,purpose),
  check (purpose <> 'transfer' or operation = 'aplicacion')
);
create index gold_ped_attempts_unit_v1 on private.gold_pedagogical_attempts_v1(user_id,curriculum,independence_key,issued_at);
create index gold_ped_attempts_objective_v1 on private.gold_pedagogical_attempts_v1(user_id,curriculum,objective_id,issued_at);
create table private.gold_pedagogical_events_v1 (
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null,
  curriculum text not null check (length(curriculum) between 1 and 100),
  session_id text not null check (length(session_id) between 1 and 200),
  surface text not null check (surface in ('test','question-bank','mistake-review','study','tutor','case','assessment')),
  event_kind text not null check (event_kind in ('question_exposed','first_answer','answer_changed','hint_opened','solution_viewed','manual_section_viewed','tutor_assistance','review_started')),
  origin text not null check (origin in ('client_reported','server_observed')),
  attempt_id uuid,
  question_id text check (length(question_id) between 1 and 200),
  manual_version_id uuid,
  manual_anchor text check (length(manual_anchor) between 1 and 200),
  selected_option text check (selected_option in ('a','b','c','d')),
  legacy_activity_event_id text check (length(legacy_activity_event_id) between 1 and 200),
  client_occurred_at timestamptz check (isfinite(client_occurred_at)),
  received_at timestamptz not null default clock_timestamp() check (isfinite(received_at)),
  primary key(user_id,event_id),
  unique(user_id,attempt_id,event_id,event_kind,origin),
  foreign key(user_id,attempt_id,curriculum,session_id,question_id)
    references private.gold_pedagogical_attempts_v1(user_id,attempt_id,curriculum,session_id,question_id) on delete cascade,
  check (attempt_id is null or question_id is not null),
  check (event_kind not in ('question_exposed','first_answer','answer_changed','hint_opened','solution_viewed') or question_id is not null),
  check ((event_kind in ('first_answer','answer_changed')) = (selected_option is not null)),
  check (event_kind <> 'manual_section_viewed' or (manual_version_id is not null and manual_anchor is not null)),
  check (manual_anchor is null or manual_version_id is not null),
  check (event_kind <> 'tutor_assistance' or question_id is not null or (manual_version_id is not null and manual_anchor is not null)),
  check (origin <> 'server_observed' or client_occurred_at is null),
  check (origin <> 'server_observed' or event_kind <> 'first_answer' or attempt_id is not null)
);
-- One server-observed first answer per issued attempt; client reports cannot
-- occupy that slot. Retries reuse their original event UUID, never overwrite.
create unique index gold_ped_events_first_v1 on private.gold_pedagogical_events_v1(user_id,attempt_id)
  where event_kind='first_answer' and origin='server_observed' and attempt_id is not null;
create index gold_ped_events_question_v1 on private.gold_pedagogical_events_v1(user_id,curriculum,question_id,received_at) where question_id is not null;
create index gold_ped_events_manual_v1 on private.gold_pedagogical_events_v1(user_id,curriculum,manual_version_id,received_at) where manual_version_id is not null;
create index gold_ped_events_attempt_v1 on private.gold_pedagogical_events_v1(user_id,attempt_id,received_at) where attempt_id is not null;
create index gold_ped_events_time_v1 on private.gold_pedagogical_events_v1(received_at);

create table private.gold_pedagogical_receipts_v1 (
  user_id uuid not null,
  attempt_id uuid not null,
  purpose text not null check (purpose in ('practice','transfer','retention')),
  event_id uuid not null,
  event_kind text not null default 'first_answer' check(event_kind='first_answer'),
  event_origin text not null default 'server_observed' check(event_origin='server_observed'),
  is_correct boolean not null,
  assistance text not null default 'unknown' check (assistance in ('none','used','unknown')),
  novelty text not null default 'unknown' check (novelty in ('verified_unseen','seen','unknown')),
  gap_verified boolean not null default false,
  retention_anchor_attempt_id uuid,
  policy_version text not null check (length(policy_version) between 1 and 100),
  verified_at timestamptz not null default clock_timestamp() check (isfinite(verified_at)),
  primary key(user_id,attempt_id),
  unique(user_id,event_id),
  foreign key(user_id,attempt_id,purpose)
    references private.gold_pedagogical_attempts_v1(user_id,attempt_id,purpose) on delete cascade,
  foreign key(user_id,attempt_id,event_id,event_kind,event_origin)
    references private.gold_pedagogical_events_v1(user_id,attempt_id,event_id,event_kind,origin) on delete cascade,
  foreign key(user_id,retention_anchor_attempt_id)
    references private.gold_pedagogical_receipts_v1(user_id,attempt_id) deferrable initially deferred,
  check (gap_verified = (retention_anchor_attempt_id is not null)),
  check (not gap_verified or purpose='retention'),
  check (retention_anchor_attempt_id is distinct from attempt_id)
);
create index gold_ped_receipts_anchor_v1 on private.gold_pedagogical_receipts_v1(user_id,retention_anchor_attempt_id) where retention_anchor_attempt_id is not null;

alter table private.gold_pedagogical_attempts_v1 enable row level security;
alter table private.gold_pedagogical_events_v1 enable row level security;
alter table private.gold_pedagogical_receipts_v1 enable row level security;
alter table private.gold_pedagogical_attempts_v1 force row level security;
alter table private.gold_pedagogical_events_v1 force row level security;
alter table private.gold_pedagogical_receipts_v1 force row level security;
revoke all on table private.gold_pedagogical_attempts_v1,private.gold_pedagogical_events_v1,private.gold_pedagogical_receipts_v1 from public,anon,authenticated,service_role;

comment on table private.gold_pedagogical_attempts_v1 is 'Dormant server-issued, versioned assessment context. No client access. Scope and canonical equivalence must be verified by future trusted adapter; snapshot IDs intentionally do not impose new dependencies on editorial tables.';
comment on table private.gold_pedagogical_events_v1 is 'Minimal pedagogical observations, not proof of mastery. Client time is untrusted. No raw text, chat, source content or answer key. Legacy activity ID is optional correlation only.';
comment on table private.gold_pedagogical_receipts_v1 is 'Reserved for future trusted server validation; server-observed first answer required structurally. SQL constraints do not themselves certify scope, novelty, absence of assistance or study gap. No backfill or writer enabled.';
