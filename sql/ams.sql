-- ============================================================
-- RollCall — Attendance Management System
-- Database File: ams.sql (XAMPP / MySQL / MariaDB / phpMyAdmin)
-- ============================================================
-- How to import in XAMPP:
--   1. Start Apache and MySQL in the XAMPP Control Panel.
--   2. Open http://localhost/phpmyadmin
--   3. Click "Import", choose this file (sql/ams.sql), and click "Go".
--   4. Run `php setup_passwords.php` once from VS Code terminal
--      to generate bcrypt hashes for the seeded accounts.
-- ============================================================

CREATE DATABASE IF NOT EXISTS `ams`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `ams`;

SET FOREIGN_KEY_CHECKS = 0;
DROP VIEW IF EXISTS `v_student_attendance_summary`;
DROP TABLE IF EXISTS `rc_leaves`;
DROP TABLE IF EXISTS `rc_attendance`;
DROP TABLE IF EXISTS `rc_enrollments`;
DROP TABLE IF EXISTS `rc_courses`;
DROP TABLE IF EXISTS `rc_users`;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. USERS (Admin, Teacher, Student)
CREATE TABLE `rc_users` (
  `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `full_name`     VARCHAR(120) NOT NULL,
  `email`         VARCHAR(180) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role`          ENUM('ADMIN', 'TEACHER', 'STUDENT') NOT NULL,
  `department`    VARCHAR(100) NOT NULL DEFAULT 'Computer Science',
  `roll_number`   VARCHAR(40)  DEFAULT NULL,
  `semester`      VARCHAR(40)  DEFAULT NULL,
  `created_at`    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_rc_users_email` (`email`),
  KEY `idx_rc_users_role` (`role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. COURSES
CREATE TABLE `rc_courses` (
  `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `course_code`   VARCHAR(24)  NOT NULL,
  `course_name`   VARCHAR(140) NOT NULL,
  `department`    VARCHAR(100) NOT NULL,
  `semester`      VARCHAR(40)  NOT NULL,
  `schedule_text` VARCHAR(80)  NOT NULL,
  `room`          VARCHAR(40)  NOT NULL,
  `teacher_id`    INT UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_rc_courses_code` (`course_code`),
  KEY `idx_rc_courses_teacher` (`teacher_id`),
  CONSTRAINT `fk_rc_courses_teacher`
    FOREIGN KEY (`teacher_id`) REFERENCES `rc_users` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. ENROLLMENTS (Student <-> Course)
CREATE TABLE `rc_enrollments` (
  `course_id`   INT UNSIGNED NOT NULL,
  `student_id`  INT UNSIGNED NOT NULL,
  `enrolled_at` TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`course_id`, `student_id`),
  KEY `idx_rc_enroll_student` (`student_id`),
  CONSTRAINT `fk_rc_enroll_course`
    FOREIGN KEY (`course_id`) REFERENCES `rc_courses` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_rc_enroll_student`
    FOREIGN KEY (`student_id`) REFERENCES `rc_users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. ATTENDANCE RECORDS (Unique per course, student, and date)
CREATE TABLE `rc_attendance` (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `course_id`  INT UNSIGNED NOT NULL,
  `student_id` INT UNSIGNED NOT NULL,
  `att_date`   DATE         NOT NULL,
  `status`     ENUM('PRESENT', 'ABSENT', 'LATE', 'EXCUSED') NOT NULL,
  `remarks`    VARCHAR(240) DEFAULT NULL,
  `marked_by`  INT UNSIGNED NOT NULL,
  `updated_at` TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_rc_attendance` (`course_id`, `student_id`, `att_date`),
  KEY `idx_rc_att_course_date` (`course_id`, `att_date`),
  KEY `idx_rc_att_student` (`student_id`),
  CONSTRAINT `fk_rc_att_course`
    FOREIGN KEY (`course_id`) REFERENCES `rc_courses` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_rc_att_student`
    FOREIGN KEY (`student_id`) REFERENCES `rc_users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_rc_att_marked_by`
    FOREIGN KEY (`marked_by`) REFERENCES `rc_users` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. LEAVE REQUESTS
CREATE TABLE `rc_leaves` (
  `id`          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `student_id`  INT UNSIGNED NOT NULL,
  `course_id`   INT UNSIGNED NOT NULL,
  `start_date`  DATE         NOT NULL,
  `end_date`    DATE         NOT NULL,
  `reason`      VARCHAR(500) NOT NULL,
  `status`      ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
  `reviewed_by` INT UNSIGNED DEFAULT NULL,
  `review_note` VARCHAR(240) DEFAULT NULL,
  `created_at`  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_rc_leaves_student` (`student_id`),
  KEY `idx_rc_leaves_course` (`course_id`),
  KEY `idx_rc_leaves_status` (`status`),
  CONSTRAINT `fk_rc_leaves_student`
    FOREIGN KEY (`student_id`) REFERENCES `rc_users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_rc_leaves_course`
    FOREIGN KEY (`course_id`) REFERENCES `rc_courses` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_rc_leaves_reviewer`
    FOREIGN KEY (`reviewed_by`) REFERENCES `rc_users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. SUMMARY VIEW (Student attendance percentage per course)
CREATE OR REPLACE VIEW `v_student_attendance_summary` AS
SELECT
  u.id AS student_id,
  u.full_name AS student_name,
  u.roll_number,
  u.email,
  c.id AS course_id,
  c.course_code,
  c.course_name,
  SUM(CASE WHEN a.status = 'PRESENT' THEN 1 ELSE 0 END) AS present_count,
  SUM(CASE WHEN a.status = 'LATE' THEN 1 ELSE 0 END)    AS late_count,
  SUM(CASE WHEN a.status = 'ABSENT' THEN 1 ELSE 0 END)  AS absent_count,
  SUM(CASE WHEN a.status = 'EXCUSED' THEN 1 ELSE 0 END) AS excused_count,
  COUNT(a.id) AS total_sessions,
  CASE
    WHEN SUM(CASE WHEN a.status IS NOT NULL AND a.status <> 'EXCUSED' THEN 1 ELSE 0 END) = 0 THEN 100.0
    ELSE ROUND(
      (SUM(CASE WHEN a.status IN ('PRESENT', 'LATE') THEN 1 ELSE 0 END) * 100.0) /
      SUM(CASE WHEN a.status IS NOT NULL AND a.status <> 'EXCUSED' THEN 1 ELSE 0 END),
      1
    )
  END AS attendance_rate
FROM rc_enrollments e
JOIN rc_users u ON u.id = e.student_id
JOIN rc_courses c ON c.id = e.course_id
LEFT JOIN rc_attendance a ON a.course_id = e.course_id AND a.student_id = e.student_id
GROUP BY u.id, u.full_name, u.roll_number, u.email, c.id, c.course_code, c.course_name;

-- ============================================================
-- SEED DATA (Run `php setup_passwords.php` to hash passwords)
-- ============================================================

INSERT INTO `rc_users` (`full_name`, `email`, `password_hash`, `role`, `department`, `roll_number`, `semester`) VALUES
  ('Sanjay Verma',    'sanjay@gmail.com',        'PENDING_SETUP_HASH', 'ADMIN',   'Administration',      NULL,         NULL),
  ('Prof. Prachi',    'prachi@gmail.com',        'PENDING_SETUP_HASH', 'TEACHER', 'Computer Science',    NULL,         NULL),
  ('Prof. Vikram Rao','vikram@campus.edu',       'PENDING_SETUP_HASH', 'TEACHER', 'Information Systems', NULL,         NULL),
  ('Ayush Sharma',    'aysuh@gmail.com',         'PENDING_SETUP_HASH', 'STUDENT', 'Computer Science',    'CS2026-001', 'Semester 4'),
  ('Priya Patel',     'priya.patel@campus.edu',  'PENDING_SETUP_HASH', 'STUDENT', 'Computer Science',    'CS2026-002', 'Semester 4'),
  ('Rohan Mehta',     'rohan.mehta@campus.edu',  'PENDING_SETUP_HASH', 'STUDENT', 'Computer Science',    'CS2026-003', 'Semester 4'),
  ('Sneha Kulkarni',  'sneha.k@campus.edu',      'PENDING_SETUP_HASH', 'STUDENT', 'Computer Science',    'CS2026-004', 'Semester 4'),
  ('Kabir Joshi',     'kabir.joshi@campus.edu',  'PENDING_SETUP_HASH', 'STUDENT', 'Computer Science',    'CS2026-005', 'Semester 4');

INSERT INTO `rc_courses` (`course_code`, `course_name`, `department`, `semester`, `schedule_text`, `room`, `teacher_id`)
SELECT 'CS301', 'Database Management Systems', 'Computer Science', 'Semester 4', 'Mon / Wed / Fri · 09:30', 'Hall B-204', id
FROM `rc_users` WHERE `email` = 'prachi@gmail.com';

INSERT INTO `rc_courses` (`course_code`, `course_name`, `department`, `semester`, `schedule_text`, `room`, `teacher_id`)
SELECT 'CS304', 'Web Technologies & PHP', 'Computer Science', 'Semester 4', 'Tue / Thu · 11:00', 'Lab C-102', id
FROM `rc_users` WHERE `email` = 'prachi@gmail.com';

INSERT INTO `rc_courses` (`course_code`, `course_name`, `department`, `semester`, `schedule_text`, `room`, `teacher_id`)
SELECT 'CS309', 'Operating Systems', 'Information Systems', 'Semester 4', 'Mon / Wed · 14:00', 'Hall A-108', id
FROM `rc_users` WHERE `email` = 'vikram@campus.edu';

-- Enroll all seeded students into all seeded courses
INSERT INTO `rc_enrollments` (`course_id`, `student_id`)
SELECT c.id, u.id
FROM `rc_courses` c
CROSS JOIN `rc_users` u
WHERE u.role = 'STUDENT';

-- Sample attendance rows across recent days
INSERT INTO `rc_attendance` (`course_id`, `student_id`, `att_date`, `status`, `remarks`, `marked_by`)
SELECT c.id, u.id, DATE_SUB(CURDATE(), INTERVAL d.n DAY),
       CASE
         WHEN u.email = 'kabir.joshi@campus.edu' AND c.course_code = 'CS301' AND d.n IN (1, 3, 5) THEN 'ABSENT'
         WHEN u.email = 'aysuh@gmail.com' AND c.course_code = 'CS304' AND d.n = 2 THEN 'LATE'
         WHEN u.email = 'rohan.mehta@campus.edu' AND d.n = 4 THEN 'ABSENT'
         ELSE 'PRESENT'
       END,
       CASE
         WHEN u.email = 'aysuh@gmail.com' AND c.course_code = 'CS304' AND d.n = 2 THEN 'Arrived 10 min late'
         ELSE NULL
       END,
       c.teacher_id
FROM `rc_courses` c
CROSS JOIN `rc_users` u
CROSS JOIN (
  SELECT 1 AS n UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5
) d
WHERE u.role = 'STUDENT';

-- Sample leave request from Ayush
INSERT INTO `rc_leaves` (`student_id`, `course_id`, `start_date`, `end_date`, `reason`, `status`)
SELECT u.id, c.id, DATE_ADD(CURDATE(), INTERVAL 2 DAY), DATE_ADD(CURDATE(), INTERVAL 3 DAY),
       'Medical appointment and follow-up checkup.', 'PENDING'
FROM `rc_users` u
JOIN `rc_courses` c ON c.course_code = 'CS301'
WHERE u.email = 'aysuh@gmail.com';
