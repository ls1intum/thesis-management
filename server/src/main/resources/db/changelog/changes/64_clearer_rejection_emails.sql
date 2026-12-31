--liquibase formatted sql
--changeset krusche:64_clearer_rejection_emails
-- The default rejection emails repeated themselves and did not say which research group had decided. The one about the
-- general requirements now also explains which applications the decision applies to.
-- Only replaces the unchanged default texts, compared without differences in whitespace. Texts that somebody edited, for
-- the platform or for a research group, are left alone.

UPDATE email_templates
SET body_html = '<p th:inline="text">Dear [[${recipient.firstName}]],</p>

<p th:inline="text">Thank you for applying to [[${application.researchGroup}]] for the thesis "[[${application.thesisTitle}]]".</p>

<p th:inline="text">Unfortunately, we cannot accept your application. We receive more applications than we can supervise.</p>

<p th:inline="text">You are welcome to apply for another thesis topic. Other research groups may also have topics that suit you.</p>

<p>[(${emailSignature})]</p>'
WHERE template_case = 'APPLICATION_REJECTED'
  AND btrim(regexp_replace(body_html, '\s+', ' ', 'g')) IN (
    '<p th:inline="text">Dear [[${recipient.firstName}]],</p> <p th:inline="text"> Thank you for your interest in pursuing your thesis under my supervision. Your application for "[[${application.thesisTitle}]]" was carefully reviewed. I have carefully reviewed your application and supporting documents. It is with regret that I inform you that I am unable to supervise your thesis. The volume of applications received this year was exceptionally high, and I have limited capacity to ensure each student receives the appropriate level of support and guidance. </p> <p th:inline="text"> I recommend exploring other supervisors or research groups who may align more closely with your qualifications and area of interest. </p> <p>[(${emailSignature})]</p>',
    '<p th:inline="text">Dear [[${recipient.firstName}]],</p> <p th:inline="text"> Thank you for your interest in pursuing your thesis under my supervision. Your application for "[[${application.thesisTitle}]]" was carefully reviewed. I have carefully reviewed your application and supporting documents. It is with regret that I inform you that I am unable to supervise your thesis. The volume of applications received this year was exceptionally high, and I have limited capacity to ensure each student receives the appropriate level of support and guidance. </p> <p th:inline="text"> I recommend reaching out to other faculty members who may align more closely with your qualifications and area of interest. </p> <p>[(${emailSignature})]</p>'
  );

UPDATE email_templates
SET body_html = '<p th:inline="text">Dear [[${recipient.firstName}]],</p>

<p th:inline="text">Thank you for applying to [[${application.researchGroup}]] for the thesis "[[${application.thesisTitle}]]".</p>

<p th:inline="text">Unfortunately, we cannot accept your application, because you do not currently meet the general requirements for a thesis in our research group.</p>

<p th:inline="text">This decision also applies to your other applications to our research group that we had not assessed yet. Your applications to other research groups are not affected, because every research group decides for itself.</p>

<p>[(${emailSignature})]</p>'
WHERE template_case = 'APPLICATION_REJECTED_STUDENT_REQUIREMENTS'
  AND btrim(regexp_replace(body_html, '\s+', ' ', 'g')) IN (
    '<p th:inline="text">Dear [[${recipient.firstName}]],</p> <p th:inline="text"> Thank you for your interest in pursuing your thesis under my supervision. Your application for "[[${application.thesisTitle}]]" was carefully reviewed. I have carefully reviewed your application and supporting documents. Unfortunately, I must inform you that you do not currently meet the necessary requirements for thesis supervision under my guidance. </p> <p th:inline="text"> I recommend exploring other supervisors or research groups who may align more closely with your qualifications and area of interest. </p> <p>[(${emailSignature})]</p>',
    '<p th:inline="text">Dear [[${recipient.firstName}]],</p> <p th:inline="text"> Thank you for your interest in pursuing your thesis under my supervision. Your application for "[[${application.thesisTitle}]]" was carefully reviewed. I have carefully reviewed your application and supporting documents. Unfortunately, I must inform you that you do not currently meet the necessary requirements for thesis supervision under my guidance. </p> <p th:inline="text"> I recommend reaching out to other faculty members who may align more closely with your qualifications and area of interest. </p> <p>[(${emailSignature})]</p>'
  );

UPDATE email_templates
SET body_html = '<p th:inline="text">Dear [[${recipient.firstName}]],</p>

<p th:inline="text">Thank you for applying to [[${application.researchGroup}]] for the thesis "[[${application.thesisTitle}]]".</p>

<p th:inline="text">Unfortunately, we cannot supervise the thesis that you suggested, because its topic does not match the current research of our group.</p>

<p th:inline="text">You are welcome to apply for one of our open topics, or to suggest your topic to a research group that works in this area.</p>

<p>[(${emailSignature})]</p>'
WHERE template_case = 'APPLICATION_REJECTED_TITLE_NOT_INTERESTING'
  AND btrim(regexp_replace(body_html, '\s+', ' ', 'g')) IN (
    '<p th:inline="text">Dear [[${recipient.firstName}]],</p> <p th:inline="text"> Thank you for your interest in pursuing your thesis under my supervision. Your application for "[[${application.thesisTitle}]]" was carefully reviewed. I have carefully reviewed your proposed thesis. However, the suggested topic does not align with the current research interests of my group, and I am unable to supervise your thesis on this basis </p> <p th:inline="text"> I encourage you to explore other research groups whose research is more closely related to your proposed area of study. </p> <p>[(${emailSignature})]</p>',
    '<p th:inline="text">Dear [[${recipient.firstName}]],</p> <p th:inline="text"> Thank you for your interest in pursuing your thesis under my supervision. Your application for "[[${application.thesisTitle}]]" was carefully reviewed. I have carefully reviewed your proposed thesis. However, the suggested topic does not align with the current research interests of my group, and I am unable to supervise your thesis on this basis </p> <p th:inline="text"> I encourage you to explore other faculty members whose research is more closely related to your proposed area of study. </p> <p>[(${emailSignature})]</p>'
  );

UPDATE email_templates
SET body_html = '<p th:inline="text">Dear [[${recipient.firstName}]],</p>

<p th:inline="text">Thank you for applying to [[${application.researchGroup}]] for the thesis "[[${application.thesisTitle}]]".</p>

<p th:inline="text">Unfortunately, we cannot accept your application, because the topic was given to another student.</p>

<p th:inline="text">You are welcome to apply for another open topic or to suggest a topic yourself.</p>

<p>[(${emailSignature})]</p>'
WHERE template_case = 'APPLICATION_REJECTED_TOPIC_FILLED'
  AND btrim(regexp_replace(body_html, '\s+', ' ', 'g')) IN (
    '<p th:inline="text">Dear [[${recipient.firstName}]],</p> <p th:inline="text"> Thank you for your interest in pursuing your thesis under my supervision. Your application for "[[${application.thesisTitle}]]" was carefully reviewed. </p> <p th:inline="text"> We found a student for the specific topic you applied for. </p> <p th:inline="text"> You can explore other topics or suggest a topic yourself in your area of interest. </p> <p>[(${emailSignature})]</p>'
  );

UPDATE email_templates
SET body_html = '<p th:inline="text">Dear [[${recipient.firstName}]],</p>

<p th:inline="text">Thank you for applying to [[${application.researchGroup}]] for the thesis "[[${application.thesisTitle}]]".</p>

<p th:inline="text">Unfortunately, we cannot accept your application, because this topic is no longer available.</p>

<p th:inline="text">You are welcome to apply for another open topic or to suggest a topic yourself.</p>

<p>[(${emailSignature})]</p>'
WHERE template_case = 'APPLICATION_REJECTED_TOPIC_OUTDATED'
  AND btrim(regexp_replace(body_html, '\s+', ' ', 'g')) IN (
    '<p th:inline="text">Dear [[${recipient.firstName}]],</p> <p th:inline="text"> Thank you for your interest in pursuing your thesis under my supervision. Your application for "[[${application.thesisTitle}]]" was carefully reviewed. </p> <p th:inline="text"> I wanted to inform you that the topic you applied for is no longer available. </p> <p th:inline="text"> You can explore other topics or suggest a topic yourself in your area of interest. </p> <p>[(${emailSignature})]</p>'
  );

UPDATE email_templates
SET body_html = '<p th:inline="text">Dear [[${recipient.firstName}]],</p>

<p th:inline="text">Thank you for applying to [[${application.researchGroup}]] for the thesis "[[${application.thesisTitle}]]".</p>

<p th:inline="text">Unfortunately, we cannot accept your application, because you do not meet the requirements of this topic.</p>

<p th:inline="text">You are welcome to apply for another topic that fits your knowledge and experience better.</p>

<p>[(${emailSignature})]</p>'
WHERE template_case = 'APPLICATION_REJECTED_TOPIC_REQUIREMENTS'
  AND btrim(regexp_replace(body_html, '\s+', ' ', 'g')) IN (
    '<p th:inline="text">Dear [[${recipient.firstName}]],</p> <p th:inline="text"> Thank you for your interest in pursuing your thesis under my supervision. Your application for "[[${application.thesisTitle}]]" was carefully reviewed. After reviewing your application and supporting documents, I regret to inform you that you do not meet the necessary requirements for the chosen thesis topic. </p> <p th:inline="text"> I recommend considering other thesis topics or reaching out to other research groups whose research focus may better align with your qualifications. </p> <p>[(${emailSignature})]</p>',
    '<p th:inline="text">Dear [[${recipient.firstName}]],</p> <p th:inline="text"> Thank you for your interest in pursuing your thesis under my supervision. Your application for "[[${application.thesisTitle}]]" was carefully reviewed. After reviewing your application and supporting documents, I regret to inform you that you do not meet the necessary requirements for the chosen thesis topic. </p> <p th:inline="text"> I recommend considering other thesis topics or reaching out to faculty members whose research focus may better align with your qualifications. </p> <p>[(${emailSignature})]</p>'
  );
