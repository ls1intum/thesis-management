--liquibase formatted sql
--changeset krusche:57_pause_topic_applications
-- Supervisors can pause new applications for a topic without closing or unpublishing it.
-- A topic is paused while applications_paused_at is set and applications_resume_at is either
-- empty or still in the future, so no scheduled job is needed to resume it on the resume date.
ALTER TABLE topics ADD COLUMN applications_paused_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE topics ADD COLUMN applications_resume_at TIMESTAMP WITH TIME ZONE;
