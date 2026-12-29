-- Turns the seed data of the end-to-end tests into data for the videos: names of people, titles, dates without odd
-- minutes, and more applicants. It runs after the logins, because a login copies the name from Keycloak.
-- Only for a throwaway database. It can run more than once.
BEGIN;

UPDATE users u SET first_name = d.first_name, last_name = d.last_name, email = d.email
FROM (VALUES
  ('examiner', 'Anna', 'Berger', 'anna.berger@example.org'),
  ('examiner2', 'Thomas', 'Lang', 'thomas.lang@example.org'),
  ('supervisor', 'Jonas', 'Weber', 'jonas.weber@example.org'),
  ('supervisor2', 'Mira', 'Schmid', 'mira.schmid@example.org'),
  ('group-admin', 'Claudia', 'Vogel', 'claudia.vogel@example.org'),
  ('avatar_test_supervisor', 'Paul', 'Richter', 'paul.richter@example.org'),
  ('student', 'Felix', 'Braun', 'felix.braun@example.org'),
  ('student2', 'Sofia', 'Keller', 'sofia.keller@example.org'),
  ('student3', 'David', 'Nowak', 'david.nowak@example.org'),
  ('student4', 'Lena', 'Huber', 'lena.huber@example.org'),
  ('student5', 'Amir', 'Rahimi', 'amir.rahimi@example.org'),
  ('delete_old_thesis', 'Erik', 'Lindner', 'erik.lindner@example.org'),
  ('delete_recent_thesis', 'Julia', 'Frank', 'julia.frank@example.org'),
  ('delete_rejected_app', 'Marco', 'Rossi', 'marco.rossi@example.org')
) AS d (university_id, first_name, last_name, email)
WHERE u.university_id = d.university_id;

-- The pictures of the tests are plain colored squares. Initials look better.
UPDATE users SET avatar = NULL;

UPDATE users SET study_program_id = (SELECT study_program_id FROM users WHERE university_id = 'student')
WHERE university_id IN ('student4', 'student5');

UPDATE topics t SET title = d.title, problem_statement = d.problem, requirements = d.requirements, goals = d.goals
FROM (VALUES
  (7, 'Energy Consumption of Build Systems',
      'Build servers run around the clock, but hardly anybody knows how much energy a build needs.',
      'Experience with Gradle or Maven.', 'Measure the energy of builds and find out which steps can be skipped.'),
  (8, 'Visualizing Software Architecture Changes',
      'Changes to the architecture are hard to notice in a review.',
      'Experience with web development.', 'Show in a pull request how it changes the architecture.'),
  (9, 'Explainable Test Failure Analysis',
      'Developers spend much time to find out why a test failed. Logs rarely point to the cause.',
      'Good knowledge of Java and testing.', 'Build and evaluate a tool that explains the cause of failed tests.'),
  (10, 'Learning Analytics for Programming Courses',
      'Instructors notice too late which students need help.',
      'Interest in teaching and data analysis.', 'Find indicators in the submissions of a course.'),
  (11, 'Accessible User Interfaces for Learning Platforms',
      'Many learning platforms are hard to use with a keyboard or a screen reader.',
      'Experience with web development.', 'Improve a learning platform together with its users.')
) AS d (number, title, problem, requirements, goals)
WHERE t.topic_id = ('00000000-0000-4000-b000-' || lpad(d.number::text, 12, '0'))::uuid;

UPDATE applications a SET motivation = d.motivation
FROM (VALUES
  ('000000000012', 'I maintain the tests of a student project and would like to save others the search for the cause.'),
  ('000000000013', 'I have worked with JUnit for two years and wrote a small tool that groups similar failures.'),
  ('000000000014', 'I would like to know how much energy our daily builds need and how to reduce it.'),
  ('000000000040', 'I built a bot that comments on pull requests and want to find out which comments help.'),
  ('000000000041', 'Reviews taught me a lot in my internship. I would like to make them easier for others.')
) AS d (number, motivation)
WHERE a.application_id = ('00000000-0000-4000-c000-' || d.number)::uuid;

UPDATE theses t SET title = d.title, abstract = coalesce(d.abstract, t.abstract)
FROM (VALUES
  ('01', 'Automated Code Review Using Large Language Models',
         '<p>Code reviews find defects early, but they take time. This thesis examines how well large language models support reviewers and where their comments mislead them.</p>'),
  ('13', 'Predicting Flaky Tests from Code Changes', NULL),
  ('14', 'Automated Feedback for Programming Exercises',
         '<p>This thesis develops hints for programming exercises and evaluates them in a course with 400 students.</p>'),
  ('15', 'Test Data Generation with Language Models', NULL),
  ('16', 'Refactoring Suggestions in Code Editors', NULL),
  ('17', 'Consensus Algorithms in Practice', NULL),
  ('18', 'Detecting Performance Regressions in Pull Requests', NULL),
  ('30', 'Cost Estimation for Agile Projects', NULL),
  ('31', 'Mutation Testing for Large Projects', NULL)
) AS d (number, title, abstract)
WHERE t.thesis_id = ('00000000-0000-4000-d000-0000000000' || d.number)::uuid;

-- A proposal with a change that is already done, and one with two open changes
UPDATE thesis_feedback SET feedback = 'Add a timeline for the milestones.', completed_at = now() - interval '5 days'
WHERE thesis_id = '00000000-0000-4000-d000-000000000002';
INSERT INTO thesis_feedback (feedback_id, thesis_id, type, feedback, requested_at, requested_by, category, severity)
SELECT d.id::uuid, '00000000-0000-4000-d000-000000000013', 'PROPOSAL', d.feedback, now() - interval '2 days',
       (SELECT user_id FROM users WHERE university_id = 'supervisor2'), d.category, d.severity
FROM (VALUES
  ('00000000-0000-4000-f000-000000000001', 'Name the projects that you use for the evaluation.', 'METHODOLOGY', 'MAJOR'),
  ('00000000-0000-4000-f000-000000000002', 'Cite the study about flaky tests in the introduction.', 'CITATION', 'MINOR')
) AS d (id, feedback, category, severity)
ON CONFLICT DO NOTHING;

-- A thesis that waits for its assessment, in a group with a grading scheme
UPDATE theses SET state = 'SUBMITTED' WHERE thesis_id = '00000000-0000-4000-d000-000000000014' AND state = 'WRITING';
INSERT INTO thesis_state_changes (thesis_id, state, changed_at)
VALUES ('00000000-0000-4000-d000-000000000014', 'SUBMITTED', now() - interval '3 days') ON CONFLICT DO NOTHING;
INSERT INTO grading_scheme_components (component_id, research_group_id, name, weight, position)
VALUES
  ('00000000-0000-4000-f100-000000000001', '00000000-0000-4000-a000-000000000001', 'Written thesis', 50, 0),
  ('00000000-0000-4000-f100-000000000002', '00000000-0000-4000-a000-000000000001', 'Implementation', 30, 1),
  ('00000000-0000-4000-f100-000000000003', '00000000-0000-4000-a000-000000000001', 'Presentation', 20, 2)
ON CONFLICT DO NOTHING;

-- Presentations: one that already took place, and the draft of a final one
UPDATE thesis_presentations SET scheduled_at = date_trunc('day', now()) - interval '5 days' + interval '13 hours'
WHERE thesis_id = '00000000-0000-4000-d000-000000000003';
UPDATE thesis_presentations SET scheduled_at = date_trunc('day', scheduled_at) + interval '13 hours';
UPDATE thesis_presentations SET type = 'FINAL', visibility = 'PUBLIC', state = 'DRAFTED'
WHERE presentation_id = (SELECT presentation_id FROM thesis_presentations
                         WHERE thesis_id = '00000000-0000-4000-d000-000000000018' AND type = 'INTERMEDIATE'
                           AND location LIKE 'Room 00.08.038%');

-- Applicants for "Real-Time Anomaly Detection in Streaming Data"
CREATE TEMP TABLE applicants (number int, first_name text, last_name text, interview text, motivation text);
INSERT INTO applicants VALUES
  (1, 'Nadia', 'Hassan', 'uncontacted', 'I analyzed sensor data in my working student job and want to go deeper.'),
  (2, 'Tom', 'Becker', 'uncontacted', 'I like statistics and have used Apache Flink in a lab course.'),
  (3, 'Clara', 'Winter', 'uncontacted', 'Anomaly detection was my favorite part of the machine learning lecture.'),
  (4, 'Leo', 'Santos', 'none', 'I would like to work on a topic that is useful for real machines.'),
  (5, 'Mei', 'Chen', 'none', 'I built a small monitoring system for my home and want to learn how to do it right.'),
  (6, 'Jan', 'Novak', 'invited', 'Streaming systems interest me since my seminar about Apache Kafka.'),
  (7, 'Elif', 'Demir', 'invited', 'I wrote my bachelor thesis about time series and would like to continue.');

INSERT INTO users (user_id, university_id, matriculation_number, email, first_name, last_name, gender, nationality,
                   study_degree, study_program, study_program_id, interests, projects, special_skills, enrolled_at,
                   updated_at, joined_at)
SELECT ('00000000-0000-4000-f200-' || lpad(a.number::text, 12, '0'))::uuid, 'applicant' || a.number,
       '0380000' || a.number, lower(a.first_name || '.' || a.last_name) || '@example.org', a.first_name, a.last_name,
       u.gender, u.nationality, u.study_degree, u.study_program, u.study_program_id, u.interests, u.projects,
       u.special_skills, u.enrolled_at, now(), now()
FROM applicants a, users u WHERE u.university_id = 'student3'
ON CONFLICT DO NOTHING;
INSERT INTO user_groups (user_id, "group")
SELECT user_id, 'student' FROM users WHERE university_id LIKE 'applicant%' ON CONFLICT DO NOTHING;

INSERT INTO applications (application_id, user_id, topic_id, motivation, state, desired_start_date, created_at,
                          thesis_type, research_group_id)
SELECT ('00000000-0000-4000-f300-' || lpad(a.number::text, 12, '0'))::uuid,
       ('00000000-0000-4000-f200-' || lpad(a.number::text, 12, '0'))::uuid,
       '00000000-0000-4000-b000-000000000003', a.motivation,
       CASE WHEN a.interview = 'none' THEN 'NOT_ASSESSED' ELSE 'INTERVIEWING' END,
       now() + interval '30 days', now() - interval '4 days', 'MASTER', '00000000-0000-4000-a000-000000000002'
FROM applicants a ON CONFLICT DO NOTHING;

INSERT INTO interviewees (interviewee_id, interview_process_id, application_id, last_invited)
SELECT ('00000000-0000-4000-f400-' || lpad(a.number::text, 12, '0'))::uuid, '00000000-0000-4000-e600-000000000001',
       ('00000000-0000-4000-f300-' || lpad(a.number::text, 12, '0'))::uuid,
       CASE WHEN a.interview = 'invited' THEN now() - interval '3 days' END
FROM applicants a WHERE a.interview <> 'none' ON CONFLICT DO NOTHING;
UPDATE interviewees SET score = 4 WHERE score > 5 AND score >= 80;
UPDATE interviewees SET score = 2 WHERE score > 5;

-- Free and booked slots in the week after next, and an interview that took place yesterday (times in UTC)
UPDATE interview_slots SET start_date = date_trunc('day', start_date) + interval '13 hours',
                           end_date = date_trunc('day', start_date) + interval '13 hours 45 minutes';
INSERT INTO interview_slots (slot_id, interview_process_id, start_date, end_date, location, interviewee_id)
VALUES
  ('00000000-0000-4000-e800-000000000008', '00000000-0000-4000-e600-000000000001', now(), now(), 'Room 01.07.023, Boltzmannstr. 3', NULL),
  ('00000000-0000-4000-e800-000000000009', '00000000-0000-4000-e600-000000000001', now(), now(), 'Room 01.07.023, Boltzmannstr. 3', NULL),
  ('00000000-0000-4000-e800-00000000000a', '00000000-0000-4000-e600-000000000001', now(), now(), 'Room 01.07.023, Boltzmannstr. 3',
   '00000000-0000-4000-f400-000000000007')
ON CONFLICT DO NOTHING;
UPDATE interview_slots s SET start_date = d.start_date, end_date = d.start_date + interval '45 minutes'
FROM (VALUES
  ('1', date_trunc('week', now()) + interval '14 days 9 hours'),
  ('3', date_trunc('week', now()) + interval '14 days 10 hours'),
  ('7', date_trunc('week', now()) + interval '15 days 9 hours'),
  ('8', date_trunc('week', now()) + interval '15 days 10 hours'),
  ('9', date_trunc('week', now()) + interval '16 days 13 hours'),
  ('a', date_trunc('day', now()) - interval '1 day' + interval '13 hours')
) AS d (number, start_date)
WHERE s.slot_id = ('00000000-0000-4000-e800-00000000000' || d.number)::uuid;

-- student-submit-application shows how to upload the documents, so there must not be any in the profile.
UPDATE users SET cv_filename = NULL, degree_filename = NULL, examination_filename = NULL
WHERE university_id = 'student4';

COMMIT;
