-- Add pdf_settings column to courses table
ALTER TABLE courses 
ADD COLUMN IF NOT EXISTS pdf_settings JSONB DEFAULT '{"universityName": "Egyptian Russian University", "facultyName": "Faculty of Management, Economics and Business Technology", "stripColorStart": "#ffd6d6", "stripColorEnd": "#ffcccc"}';

-- Create storage bucket for course assets if it doesn't exist
INSERT INTO storage.buckets (id, name, public)
VALUES ('course-assets', 'course-assets', true)
ON CONFLICT (id) DO NOTHING;

-- Drop existing policies if they exist to avoid conflicts
DROP POLICY IF EXISTS "Public Access" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated Upload" ON storage.objects;
DROP POLICY IF EXISTS "Owner Update" ON storage.objects;
DROP POLICY IF EXISTS "Owner Delete" ON storage.objects;

-- Policy to allow public read access to course assets
CREATE POLICY "Public Access"
ON storage.objects FOR SELECT
USING ( bucket_id = 'course-assets' );

-- Policy to allow authenticated users to upload course assets
CREATE POLICY "Authenticated Upload"
ON storage.objects FOR INSERT
WITH CHECK ( bucket_id = 'course-assets' AND auth.role() = 'authenticated' );

-- Policy to allow users to update their own assets (optional, but good for re-uploads)
CREATE POLICY "Owner Update"
ON storage.objects FOR UPDATE
USING ( bucket_id = 'course-assets' AND auth.uid() = owner );

-- Policy to allow users to delete their own assets
CREATE POLICY "Owner Delete"
ON storage.objects FOR DELETE
USING ( bucket_id = 'course-assets' AND auth.uid() = owner );
