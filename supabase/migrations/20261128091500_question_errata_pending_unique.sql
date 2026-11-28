-- Prevent duplicate pending errata reports by the same user on the same question.
-- Once a report is reviewed/resolved/dismissed, the user can report again if needed.
create unique index if not exists idx_question_errata_reports_one_pending_per_user_question
  on public.question_errata_reports (user_id, question_id)
  where status = 'pending';
