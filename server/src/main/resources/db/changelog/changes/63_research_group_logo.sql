--liquibase formatted sql

--changeset krusche:63-research-group-logo
--comment: Research groups can have a logo; the column has the name of the stored file
ALTER TABLE research_groups
    ADD COLUMN logo_filename TEXT;
