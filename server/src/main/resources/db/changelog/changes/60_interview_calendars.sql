--liquibase formatted sql
--changeset krusche:60_interview_calendars
-- Secret part of the address with which a calendar app shows a person's interviews. Calendar apps cannot log in, so
-- whoever knows the token can read the calendar. The token is stored in clear because the person can look at the
-- address again; it only opens this calendar and can be replaced at any time.

CREATE TABLE interview_calendars (
    user_id UUID PRIMARY KEY REFERENCES users(user_id) ON DELETE CASCADE,
    token VARCHAR(64) NOT NULL UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);
