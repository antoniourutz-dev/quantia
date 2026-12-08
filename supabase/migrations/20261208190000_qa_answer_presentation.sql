-- Additive only. Existing attempts remain NULL (unknown presentation).
-- Client-recorded evidence is not an authoritative key or score.
alter table app.question_attempt_events
  add column if not exists answer_presentation jsonb;
alter table app.question_attempt_events
  add constraint qa_answer_presentation_shape check (
    answer_presentation is null or (
      jsonb_typeof(answer_presentation) = 'object'
      and answer_presentation->>'version' in ('1','2','3')
      and answer_presentation->>'provenance' = 'recorded'
      and answer_presentation->>'sourceKey' ~ '^[0-9]{1,10}:[a-f0-9]{1,8}$'
      and jsonb_typeof(answer_presentation->'order') = 'array'
      and answer_presentation->'order' @> '["a","b","c","d"]'::jsonb
      and answer_presentation->'order' <@ '["a","b","c","d"]'::jsonb
      and jsonb_array_length(answer_presentation->'order') = 4
    ) is true
  ) not valid;
alter table app.question_attempt_events validate constraint qa_answer_presentation_shape;
comment on column app.question_attempt_events.answer_presentation is
  'Client-recorded option order; NULL for unknown legacy order. Never used for scoring.';
