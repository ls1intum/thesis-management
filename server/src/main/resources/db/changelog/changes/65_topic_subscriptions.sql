--liquibase formatted sql
--changeset krusche:65_topic_subscriptions
-- Students can get one email per day with the new topics of the research groups they choose.
-- A row is one research group a user chose. notified_until is the time up to which the user knows its topics: it starts
-- with the subscription, so topics that were published before are not sent. thesis_type is NULL for all types and the
-- same in all rows of a user.

CREATE TABLE topic_subscriptions (
    user_id UUID NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
    research_group_id UUID NOT NULL REFERENCES research_groups (research_group_id) ON DELETE CASCADE,
    thesis_type TEXT,
    notified_until TIMESTAMP WITH TIME ZONE NOT NULL,
    PRIMARY KEY (user_id, research_group_id)
);
CREATE INDEX idx_topic_subscriptions_research_group ON topic_subscriptions (research_group_id);

INSERT INTO email_templates (email_template_id, research_group_id, template_case, description, subject, body_html, language, created_at, updated_at, updated_by)
VALUES (
    gen_random_uuid(),
    NULL,
    'TOPIC_DIGEST',
    'Daily summary of the new topics of the research groups a user chose in the notification settings',
    'New Thesis Topics',
    '<p th:inline="text">Dear [[${recipient.firstName}]],</p>

<p>There are new thesis topics in the research groups that you follow:</p>

<div th:each="group : ${researchGroups}">
<p><strong>[[${group.name}]]</strong></p>
<ul>
<li th:each="topic : ${group.topics}"><a target="_blank" rel="noopener noreferrer nofollow" th:href="${topic.url}">[[${topic.title}]]</a><span th:if="${topic.thesisTypes != ''''}"> ([[${topic.thesisTypes}]])</span></li>
</ul>
</div>

<p>[(${emailSignature})]</p>',
    'en',
    NOW(),
    NOW(),
    NULL
) ON CONFLICT (template_case, language) WHERE research_group_id IS NULL DO NOTHING;
