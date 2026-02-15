-- تحديث دالة get_student_reports لتُرجع تفاصيل المحاضرات والسكاشن والمعامل
-- Run this in Supabase SQL Editor

DROP FUNCTION IF EXISTS get_student_reports(text);

CREATE OR REPLACE FUNCTION get_student_reports(p_university_id TEXT)
RETURNS TABLE (
    courseid UUID,
    coursename TEXT,
    coursecode TEXT,
    present BIGINT,
    absent BIGINT,
    excused BIGINT,
    total BIGINT,
    rate INTEGER,
    lectures_present BIGINT,
    lectures_absent BIGINT,
    lectures_total BIGINT,
    sections_present BIGINT,
    sections_absent BIGINT,
    sections_total BIGINT,
    labs_present BIGINT,
    labs_absent BIGINT,
    labs_total BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_student_id UUID;
BEGIN
    -- Find student ID from any owner (since student can be enrolled in multiple courses)
    SELECT id INTO v_student_id
    FROM students
    WHERE university_id = p_university_id
    LIMIT 1;
    
    IF v_student_id IS NULL THEN
        RETURN;
    END IF;
    
    RETURN QUERY
    SELECT 
        c.id AS courseid,
        c.name AS coursename,
        c.code AS coursecode,
        -- Total counts
        COUNT(ar.id) FILTER (WHERE ar.status = 'present') AS present,
        COUNT(ar.id) FILTER (WHERE ar.status = 'absent') AS absent,
        COUNT(ar.id) FILTER (WHERE ar.status = 'excused') AS excused,
        COUNT(ar.id) AS total,
        CASE 
            WHEN COUNT(ar.id) > 0 
            THEN (COUNT(ar.id) FILTER (WHERE ar.status = 'present') * 100 / COUNT(ar.id))::INTEGER
            ELSE 0
        END AS rate,
        -- Lecture breakdown
        COUNT(ar.id) FILTER (WHERE ar.status = 'present' AND ar.type = 'lecture') AS lectures_present,
        COUNT(ar.id) FILTER (WHERE ar.status = 'absent' AND ar.type = 'lecture') AS lectures_absent,
        COUNT(ar.id) FILTER (WHERE ar.type = 'lecture') AS lectures_total,
        -- Section breakdown  
        COUNT(ar.id) FILTER (WHERE ar.status = 'present' AND ar.type = 'section') AS sections_present,
        COUNT(ar.id) FILTER (WHERE ar.status = 'absent' AND ar.type = 'section') AS sections_absent,
        COUNT(ar.id) FILTER (WHERE ar.type = 'section') AS sections_total,
        -- Lab breakdown
        COUNT(ar.id) FILTER (WHERE ar.status = 'present' AND ar.type = 'lab') AS labs_present,
        COUNT(ar.id) FILTER (WHERE ar.status = 'absent' AND ar.type = 'lab') AS labs_absent,
        COUNT(ar.id) FILTER (WHERE ar.type = 'lab') AS labs_total
    FROM courses c
    INNER JOIN enrollments e ON e.course_id = c.id
    LEFT JOIN attendance_records ar ON ar.course_id = c.id AND ar.student_id = v_student_id
    WHERE e.student_id = v_student_id
    GROUP BY c.id, c.name, c.code
    ORDER BY c.name;
END;
$$;

-- Grant access to anonymous users (for students scanning QR)
GRANT EXECUTE ON FUNCTION get_student_reports(text) TO anon;
GRANT EXECUTE ON FUNCTION get_student_reports(text) TO authenticated;
