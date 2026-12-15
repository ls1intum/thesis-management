--liquibase formatted sql
--changeset krusche:56_hide_empty_final_grade_feedback
-- The final grade email always showed a "Feedback" heading, followed by nothing when the examiner
-- left the feedback empty. Show the paragraph only when there is feedback, in the default template
-- and any research group copies. Copies saved through the template editor have the feedback as an
-- inlined expression instead of the <span th:utext=…>; those are matched too. Copies whose feedback
-- paragraph was rewritten otherwise are left alone.
-- Idempotent: the match requires a <p> without attributes, which this update adds.

UPDATE email_templates
SET body_html = regexp_replace(body_html,
  '<p>(\s*<strong>Feedback</strong>\s*<br\s*/?>\s*(<span th:utext="\$\{thesis\.finalFeedback\}"></span>|\[\(\$\{thesis\.finalFeedback\}\)\]|\[\[\$\{thesis\.finalFeedback\}\]\])\s*</p>)',
  '<p th:if="${thesis.finalFeedback != ''''}">\1',
  'g')
WHERE template_case = 'THESIS_FINAL_GRADE'
  AND body_html ~ '<p>\s*<strong>Feedback</strong>\s*<br\s*/?>\s*(<span th:utext="\$\{thesis\.finalFeedback\}"></span>|\[\(\$\{thesis\.finalFeedback\}\)\]|\[\[\$\{thesis\.finalFeedback\}\]\])\s*</p>';
