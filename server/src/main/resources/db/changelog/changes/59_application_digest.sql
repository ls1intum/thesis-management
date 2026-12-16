--liquibase formatted sql
--changeset krusche:59_application_digest
-- Research groups can bundle the emails about new applications into one digest per day or week.
-- applications.digest_pending_since marks an application that was created while the digest was on:
-- the staff members get it in the next digest instead of a separate email. The digest job clears the
-- mark when it has sent the application, so an application is never in two digests.

ALTER TABLE research_group_settings ADD COLUMN application_digest_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE research_group_settings ADD COLUMN application_digest_interval VARCHAR(16) NOT NULL DEFAULT 'DAILY';
ALTER TABLE research_group_settings ADD CONSTRAINT chk_research_group_settings_application_digest_interval
    CHECK (application_digest_interval IN ('DAILY', 'WEEKLY'));

ALTER TABLE applications ADD COLUMN digest_pending_since TIMESTAMP WITH TIME ZONE;
CREATE INDEX idx_applications_digest_pending ON applications (research_group_id) WHERE digest_pending_since IS NOT NULL;

INSERT INTO email_templates (email_template_id, research_group_id, template_case, description, subject, body_html, language, created_at, updated_at, updated_by)
VALUES (
    gen_random_uuid(),
    NULL,
    'APPLICATION_DIGEST',
    'Daily or weekly summary of new applications for supervisors and examiners. Sent instead of one email per application when the research group turns on the application digest.',
    'Thesis Application Digest',
    '<p th:inline="text">Dear [[${recipient.firstName}]],</p>

<p th:inline="text">
New thesis applications since the last summary: <strong>[[${applicationCount}]]</strong>
</p>

<ul>
<li th:each="app : ${applications}"><strong>[[${app.studentName}]]</strong><span th:if="${app.thesisTitle != ''''}"> applied for "[[${app.thesisTitle}]]"</span>: <a target="_blank" rel="noopener noreferrer nofollow" th:href="${app.applicationUrl}">[[${app.applicationUrl}]]</a></li>
</ul>

<p th:inline="text">
Review Applications: <a target="_blank" rel="noopener noreferrer nofollow" th:href="${applicationsUrl}">[[${applicationsUrl}]]</a>
</p>

<p>[(${emailSignature})]</p>',
    'en',
    NOW(),
    NOW(),
    NULL
) ON CONFLICT (template_case, language) WHERE research_group_id IS NULL DO NOTHING;
