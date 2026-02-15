-- ====================================
-- STEP 1: CREATE TABLES (Safe - won't fail if exists)
-- ====================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  full_name TEXT,
  email TEXT UNIQUE,
  role TEXT CHECK (role IN ('instructor', 'admin')) DEFAULT 'instructor',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Courses table
CREATE TABLE IF NOT EXISTS courses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID REFERENCES auth.users ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  department TEXT,
  collaborators TEXT[] DEFAULT '{}',
  attendance_weights JSONB DEFAULT '{"lecture": 1, "section": 1, "lab": 1}',
  warning_thresholds JSONB DEFAULT '{"warning1": 2, "warning2": 4, "deprivation": 6}',
  structure TEXT DEFAULT 'lecture_section',
  start_dates JSONB DEFAULT '{}',
  grading_rules JSONB DEFAULT '{}',
  category_caps JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Students table
CREATE TABLE IF NOT EXISTS students (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID REFERENCES auth.users ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  university_id TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(owner_id, university_id)
);

-- Enrollments table
CREATE TABLE IF NOT EXISTS enrollments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  course_id UUID REFERENCES courses ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES students ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(course_id, student_id)
);

-- Attendance records table
CREATE TABLE IF NOT EXISTS attendance_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  course_id UUID REFERENCES courses ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES students ON DELETE CASCADE NOT NULL,
  date DATE NOT NULL,
  status TEXT CHECK (status IN ('present', 'absent', 'excused')) NOT NULL,
  type TEXT CHECK (type IN ('lecture', 'section', 'lab')) NOT NULL,
  session_number INTEGER,
  device_name TEXT,
  device_id TEXT,
  timestamp TIMESTAMPTZ,
  ip_address TEXT,
  location JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Grade items table
CREATE TABLE IF NOT EXISTS grade_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  course_id UUID REFERENCES courses ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  type TEXT CHECK (type IN ('quiz', 'assignment', 'midterm', 'final', 'project', 'bonus', 'participation')) NOT NULL,
  max_score NUMERIC NOT NULL,
  weight NUMERIC,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Student grades table
CREATE TABLE IF NOT EXISTS student_grades (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID REFERENCES students ON DELETE CASCADE NOT NULL,
  grade_item_id UUID REFERENCES grade_items ON DELETE CASCADE NOT NULL,
  score NUMERIC,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(student_id, grade_item_id)
);

-- Sessions metadata table
CREATE TABLE IF NOT EXISTS sessions_metadata (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  course_id UUID REFERENCES courses ON DELETE CASCADE NOT NULL,
  type TEXT CHECK (type IN ('lecture', 'section', 'lab')) NOT NULL,
  number INTEGER NOT NULL,
  status TEXT CHECK (status IN ('active', 'cancelled')) DEFAULT 'active',
  cancellation_reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(course_id, type, number)
);

-- ====================================
-- STEP 2: CREATE INDEXES (Safe - won't fail if exists)
-- ====================================

CREATE INDEX IF NOT EXISTS idx_courses_owner ON courses(owner_id);
CREATE INDEX IF NOT EXISTS idx_students_owner ON students(owner_id);
CREATE INDEX IF NOT EXISTS idx_students_university_id ON students(university_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_course ON enrollments(course_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_student ON enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_attendance_course ON attendance_records(course_id);
CREATE INDEX IF NOT EXISTS idx_attendance_student ON attendance_records(student_id);
CREATE INDEX IF NOT EXISTS idx_attendance_session ON attendance_records(course_id, type, session_number);
CREATE INDEX IF NOT EXISTS idx_grade_items_course ON grade_items(course_id);
CREATE INDEX IF NOT EXISTS idx_student_grades_student ON student_grades(student_id);
CREATE INDEX IF NOT EXISTS idx_student_grades_item ON student_grades(grade_item_id);
CREATE INDEX IF NOT EXISTS idx_sessions_course ON sessions_metadata(course_id);

-- ====================================
-- VERIFICATION - Run this to check if tables were created
-- ====================================
SELECT 'Tables Created Successfully!' as status;
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public'
ORDER BY table_name;
