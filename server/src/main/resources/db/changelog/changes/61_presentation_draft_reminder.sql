--liquibase formatted sql
--changeset krusche:61_presentation_draft_reminder
-- Supervisors are reminded once of a presentation that is still a draft a week before its date.
-- draft_reminder_sent_for is the date the reminder was sent for, not the time it was sent: a presentation
-- that is moved to another date no longer matches it and is reminded of again.
-- It has the same type as scheduled_at, so that comparing them never depends on the time zone of the session.

ALTER TABLE thesis_presentations ADD COLUMN draft_reminder_sent_for TIMESTAMP;

INSERT INTO email_templates (email_template_id, research_group_id, template_case, description, subject, body_html, language, created_at, updated_at, updated_by)
VALUES (
    gen_random_uuid(),
    NULL,
    'THESIS_PRESENTATION_DRAFT_REMINDER',
    'Reminder for supervisors about a presentation in the next seven days that is still a draft',
    'Presentation Not Scheduled Yet',
    '<p th:inline="text">Dear [[${recipient.firstName}]],</p>

<p th:inline="text">
The presentation of [[${thesis.students}]] for the thesis "[[${thesis.title}]]" takes place soon, but it is still a draft. Nobody has been notified about it yet: this happens when you schedule the presentation.
</p>

<p th:inline="text">
<strong>Type</strong><br />
[[${presentation.type}]]
</p>

<p th:inline="text">
<strong>Date</strong><br />
[[${presentation.scheduledAt}]]
</p>

<p th:inline="text">
<strong>Location</strong><br />
[[${presentation.location}]]
</p>

<p th:inline="text">
<strong>Stream URL</strong><br />
[[${presentation.streamUrl}]]
</p>

<p th:inline="text">
Schedule Presentation: <a target="_blank" rel="noopener noreferrer nofollow" th:href="${schedulePresentationUrl}">[[${schedulePresentationUrl}]]</a>
</p>

<p>[(${emailSignature})]</p>',
    'en',
    NOW(),
    NOW(),
    NULL
) ON CONFLICT (template_case, language) WHERE research_group_id IS NULL DO NOTHING;
