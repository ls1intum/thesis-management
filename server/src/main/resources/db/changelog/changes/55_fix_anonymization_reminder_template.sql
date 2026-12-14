--liquibase formatted sql
--changeset krusche:55_fix_anonymization_reminder_template
-- The thesis anonymization reminder (migration 32) was written with {{…}} placeholders, which
-- Thymeleaf does not process: the email showed "{{recipient}}", "{{#each theses}}" and so on.
-- Rewrite them as Thymeleaf, in the default template and any research group copies. Copies saved
-- through the editor may have the {{#each}} lines wrapped in list items; those are matched too.
-- Idempotent: rows without {{ placeholders are left alone.

UPDATE email_templates
SET body_html = regexp_replace(
  REPLACE(REPLACE(REPLACE(body_html,
    '{{recipient}}', '[[${recipient.firstName}]]'),
    '{{researchGroupName}}', '[[${researchGroupName}]]'),
    '{{anonymizationDate}}', '[[${anonymizationDate}]]'),
  '(<li>(<p>)?)?\s*\{\{#each theses\}\}[\s\S]*?\{\{/each\}\}\s*((</p>)?</li>)?',
  '<li th:each="thesisTitle : ${theses}" th:text="${thesisTitle}">Thesis title</li>'
)
WHERE template_case = 'THESIS_ANONYMIZATION_REMINDER'
  AND body_html LIKE '%{{%';
