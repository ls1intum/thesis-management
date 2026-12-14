--liquibase formatted sql

--changeset thesis:51-remove-student-group-from-staff
-- Creating a thesis, or reverting a finished or dropped-out one, used to give the student group to
-- everyone listed as a student, including advisors and supervisors (#1473). The student group is
-- exclusive with those roles, and a staff member who has it is treated as a student (for example,
-- they see every research group and cannot create theses in their own). Remove it from them.
DELETE FROM user_groups student
WHERE student."group" = 'student'
  AND EXISTS (SELECT 1
              FROM user_groups staff
              WHERE staff.user_id = student.user_id
                AND staff."group" IN ('advisor', 'supervisor'));
