-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==============================================
-- PROFILES TABLE
-- ==============================================
CREATE TABLE IF NOT EXISTS profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  full_name TEXT,
  email TEXT UNIQUE,
  role TEXT CHECK (role IN ('instructor', 'admin')) DEFAULT 'instructor',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================
-- COURSES TABLE
-- ==============================================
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

-- ==============================================
-- STUDENTS TABLE
-- ==============================================
CREATE TABLE IF NOT EXISTS students (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID REFERENCES auth.users ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  university_id TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(owner_id, university_id)
);

-- ==============================================
-- ENROLLMENTS TABLE
-- ==============================================
CREATE TABLE IF NOT EXISTS enrollments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  course_id UUID REFERENCES courses ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES students ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(course_id, student_id)
);

-- ==============================================
-- ATTENDANCE RECORDS TABLE
-- ==============================================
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

-- ==============================================
-- GRADE ITEMS TABLE
-- ==============================================
CREATE TABLE IF NOT EXISTS grade_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  course_id UUID REFERENCES courses ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  type TEXT CHECK (type IN ('quiz', 'assignment', 'midterm', 'final', 'project', 'bonus', 'participation')) NOT NULL,
  max_score NUMERIC NOT NULL,
  weight NUMERIC,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================
-- STUDENT GRADES TABLE
-- ==============================================
CREATE TABLE IF NOT EXISTS student_grades (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID REFERENCES students ON DELETE CASCADE NOT NULL,
  grade_item_id UUID REFERENCES grade_items ON DELETE CASCADE NOT NULL,
  score NUMERIC,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(student_id, grade_item_id)
);

-- ==============================================
-- SESSIONS METADATA TABLE
-- ==============================================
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

-- ==============================================
-- INDEXES FOR PERFORMANCE
-- ==============================================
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

-- ==============================================
-- ENABLE ROW LEVEL SECURITY
-- ==============================================
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE grade_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_grades ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions_metadata ENABLE ROW LEVEL SECURITY;

-- ==============================================
-- RLS POLICIES - PROFILES
-- ==============================================
CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- ==============================================
-- RLS POLICIES - COURSES
-- ==============================================
CREATE POLICY "Users can view own or collaborated courses"
  ON courses FOR SELECT
  USING (
    auth.uid() = owner_id 
    OR auth.email() = ANY(collaborators)
  );

CREATE POLICY "Users can insert own courses"
  ON courses FOR INSERT
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Users can update own courses"
  ON courses FOR UPDATE
  USING (auth.uid() = owner_id);

CREATE POLICY "Users can delete own courses"
  ON courses FOR DELETE
  USING (auth.uid() = owner_id);

-- ==============================================
-- RLS POLICIES - STUDENTS
-- ==============================================
CREATE POLICY "Users can view own students"
  ON students FOR SELECT
  USING (auth.uid() = owner_id);

CREATE POLICY "Users can insert own students"
  ON students FOR INSERT
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Users can update own students"
  ON students FOR UPDATE
  USING (auth.uid() = owner_id);

CREATE POLICY "Users can delete own students"
  ON students FOR DELETE
  USING (auth.uid() = owner_id);

-- ==============================================
-- RLS POLICIES - ENROLLMENTS
-- ==============================================
CREATE POLICY "Users can view enrollments for their courses"
  ON enrollments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND (courses.owner_id = auth.uid() OR auth.email() = ANY(courses.collaborators))
    )
  );

CREATE POLICY "Users can insert enrollments for their courses"
  ON enrollments FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND courses.owner_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete enrollments for their courses"
  ON enrollments FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND courses.owner_id = auth.uid()
    )
  );

-- ==============================================
-- RLS POLICIES - ATTENDANCE RECORDS
-- ==============================================
CREATE POLICY "Users can view attendance for their courses"
  ON attendance_records FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND (courses.owner_id = auth.uid() OR auth.email() = ANY(courses.collaborators))
    )
  );

CREATE POLICY "Users can insert attendance for their courses"
  ON attendance_records FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND (courses.owner_id = auth.uid() OR auth.email() = ANY(courses.collaborators))
    )
  );

CREATE POLICY "Users can update attendance for their courses"
  ON attendance_records FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND (courses.owner_id = auth.uid() OR auth.email() = ANY(courses.collaborators))
    )
  );

CREATE POLICY "Users can delete attendance for their courses"
  ON attendance_records FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND courses.owner_id = auth.uid()
    )
  );

-- ==============================================
-- RLS POLICIES - GRADE ITEMS
-- ==============================================
CREATE POLICY "Users can view grade items for their courses"
  ON grade_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND (courses.owner_id = auth.uid() OR auth.email() = ANY(courses.collaborators))
    )
  );

CREATE POLICY "Users can insert grade items for their courses"
  ON grade_items FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND courses.owner_id = auth.uid()
    )
  );

CREATE POLICY "Users can update grade items for their courses"
  ON grade_items FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND courses.owner_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete grade items for their courses"
  ON grade_items FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND courses.owner_id = auth.uid()
    )
  );

-- ==============================================
-- RLS POLICIES - STUDENT GRADES
-- ==============================================
CREATE POLICY "Users can view student grades for their courses"
  ON student_grades FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM grade_items 
      JOIN courses ON grade_items.course_id = courses.id
      WHERE grade_items.id = grade_item_id 
      AND (courses.owner_id = auth.uid() OR auth.email() = ANY(courses.collaborators))
    )
  );

CREATE POLICY "Users can insert student grades for their courses"
  ON student_grades FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM grade_items 
      JOIN courses ON grade_items.course_id = courses.id
      WHERE grade_items.id = grade_item_id 
      AND courses.owner_id = auth.uid()
    )
  );

CREATE POLICY "Users can update student grades for their courses"
  ON student_grades FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM grade_items 
      JOIN courses ON grade_items.course_id = courses.id
      WHERE grade_items.id = grade_item_id 
      AND courses.owner_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete student grades for their courses"
  ON student_grades FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM grade_items 
      JOIN courses ON grade_items.course_id = courses.id
      WHERE grade_items.id = grade_item_id 
      AND courses.owner_id = auth.uid()
    )
  );

-- ==============================================
-- RLS POLICIES - SESSIONS METADATA
-- ==============================================
CREATE POLICY "Users can view sessions for their courses"
  ON sessions_metadata FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND (courses.owner_id = auth.uid() OR auth.email() = ANY(courses.collaborators))
    )
  );

CREATE POLICY "Users can insert sessions for their courses"
  ON sessions_metadata FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND courses.owner_id = auth.uid()
    )
  );

CREATE POLICY "Users can update sessions for their courses"
  ON sessions_metadata FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND courses.owner_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete sessions for their courses"
  ON sessions_metadata FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM courses 
      WHERE courses.id = course_id 
      AND courses.owner_id = auth.uid()
    )
  );

-- ==============================================
-- FUNCTIONS AND TRIGGERS
-- ==============================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_courses_updated_at BEFORE UPDATE ON courses
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_student_grades_updated_at BEFORE UPDATE ON student_grades
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email)
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to create profile on signup
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
