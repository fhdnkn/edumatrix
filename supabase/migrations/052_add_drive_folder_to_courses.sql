-- Migration: Add Google Drive folder data to courses table
-- This allows all users with access to a course to see the same course file

-- Add column to store Google Drive folder data (JSON format)
ALTER TABLE public.courses 
ADD COLUMN IF NOT EXISTS drive_folder_data JSONB DEFAULT NULL;

-- Add comment for documentation
COMMENT ON COLUMN public.courses.drive_folder_data IS 'Stores Google Drive folder structure for the course file (mainFolder, subfolders)';

-- Create an index for faster lookups (optional, only if needed)
-- CREATE INDEX IF NOT EXISTS idx_courses_drive_folder ON courses USING GIN (drive_folder_data);

SELECT 'Migration complete: drive_folder_data column added to courses table' as status;
