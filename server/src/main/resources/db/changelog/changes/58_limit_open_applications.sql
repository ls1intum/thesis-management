--liquibase formatted sql
--changeset krusche:58_limit_open_applications
-- Research groups can limit how many open applications (not assessed or interviewing) a student can
-- have in the group at the same time. Off by default, so existing groups keep accepting any number.
ALTER TABLE research_group_settings ADD COLUMN IF NOT EXISTS application_limit_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE research_group_settings ADD COLUMN IF NOT EXISTS max_open_applications INT NOT NULL DEFAULT 3;
ALTER TABLE research_group_settings ADD CONSTRAINT research_group_settings_max_open_applications_check
    CHECK (max_open_applications >= 1);
