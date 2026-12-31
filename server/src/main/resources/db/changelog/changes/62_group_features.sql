--liquibase formatted sql

--changeset krusche:62-group-features
--comment: Research groups can turn off presentations and interviews; both stay on for the existing groups
ALTER TABLE research_group_settings
    ADD COLUMN presentations_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN interviews_enabled BOOLEAN NOT NULL DEFAULT TRUE;
