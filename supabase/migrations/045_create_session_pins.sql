-- Create table for temporary session PINs
CREATE TABLE IF NOT EXISTS public.session_pins (
  course_id UUID PRIMARY KEY REFERENCES public.courses(id) ON DELETE CASCADE,
  pin TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS: Allow instructors to manage their course PINs
ALTER TABLE public.session_pins ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Instructors can manage their course session PINs"
  ON public.session_pins
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.courses
      WHERE courses.id = session_pins.course_id
      AND courses.owner_id = auth.uid()
    )
  );

-- Function to auto-update updated_at
CREATE OR REPLACE FUNCTION update_session_pin_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER session_pins_updated_at
  BEFORE UPDATE ON public.session_pins
  FOR EACH ROW
  EXECUTE FUNCTION update_session_pin_timestamp();
