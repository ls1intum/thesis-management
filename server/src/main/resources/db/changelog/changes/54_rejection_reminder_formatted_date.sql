--liquibase formatted sql
--changeset krusche:54_rejection_reminder_formatted_date
-- The automatic rejection reminder formatted its dates with ${#temporals.format(...)}, which the
-- template validator forbids (${#...}), so research groups could not save this template once the
-- editor kept its Thymeleaf attributes. The server now provides the formatted date. Idempotent.

UPDATE email_templates
SET body_html = REPLACE(
  REPLACE(
    REPLACE(
      body_html,
      '${#temporals.format(app.rejectionDate, ''yyyy-MM-dd'')}',
      '${app.formattedRejectionDate}'
    ),
    '${#temporals.format(app.rejectionDate, ''dd.MM.yyyy'')}',
    '${app.formattedRejectionDate}'
  ),
  '>dd.MM.yyyy</span>',
  '>yyyy-MM-dd</span>'
)
WHERE body_html LIKE '%#temporals.format(app.rejectionDate%'
   OR body_html LIKE '%${app.formattedRejectionDate}"%>dd.MM.yyyy</span>%';
