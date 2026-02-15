-- Update Admin Permissions
UPDATE profiles
SET permissions = '{
    "overview_view": true,
    "users_manage": true,
    "students_manage": true,
    "attendance_access": true,
    "surveys_access": true,
    "schedules_access": true,
    "attendance_create_course": true,
    "attendance_mark": true,
    "attendance_qr_generate": true,
    "attendance_reports_view": true,
    "attendance_export": true,
    "survey_course_evaluation_view": true,
    "survey_student_satisfaction_view": true,
    "survey_analyze": true,
    "survey_export": true,
    "schedule_lectures_create": true,
    "schedule_midterm_create": true,
    "schedule_final_create": true,
    "schedule_edit": true,
    "schedule_delete": true
}'::jsonb
WHERE role = 'admin';

-- Update Lecturer Permissions
UPDATE profiles
SET permissions = '{
    "overview_view": true,
    "users_manage": false,
    "students_manage": true,
    "attendance_access": true,
    "surveys_access": true,
    "schedules_access": true,
    "attendance_create_course": true,
    "attendance_mark": true,
    "attendance_qr_generate": true,
    "attendance_reports_view": true,
    "attendance_export": true,
    "survey_course_evaluation_view": true,
    "survey_student_satisfaction_view": true,
    "survey_analyze": true,
    "survey_export": true,
    "schedule_lectures_create": true,
    "schedule_midterm_create": true,
    "schedule_final_create": true,
    "schedule_edit": true,
    "schedule_delete": true
}'::jsonb
WHERE role = 'lecturer';

-- Update Assistant Permissions
UPDATE profiles
SET permissions = '{
    "overview_view": true,
    "users_manage": false,
    "students_manage": true,
    "attendance_access": true,
    "surveys_access": false,
    "schedules_access": true,
    "attendance_create_course": false,
    "attendance_mark": true,
    "attendance_qr_generate": true,
    "attendance_reports_view": true,
    "attendance_export": true,
    "survey_course_evaluation_view": false,
    "survey_student_satisfaction_view": false,
    "survey_analyze": false,
    "survey_export": false,
    "schedule_lectures_create": true,
    "schedule_midterm_create": false,
    "schedule_final_create": false,
    "schedule_edit": true,
    "schedule_delete": false
}'::jsonb
WHERE role = 'assistant';

-- Update Student Permissions
UPDATE profiles
SET permissions = '{
    "overview_view": true,
    "users_manage": false,
    "students_manage": false,
    "attendance_access": false,
    "surveys_access": false,
    "schedules_access": false,
    "attendance_create_course": false,
    "attendance_mark": false,
    "attendance_qr_generate": false,
    "attendance_reports_view": false,
    "attendance_export": false,
    "survey_course_evaluation_view": false,
    "survey_student_satisfaction_view": false,
    "survey_analyze": false,
    "survey_export": false,
    "schedule_lectures_create": false,
    "schedule_midterm_create": false,
    "schedule_final_create": false,
    "schedule_edit": false,
    "schedule_delete": false
}'::jsonb
WHERE role = 'student';
