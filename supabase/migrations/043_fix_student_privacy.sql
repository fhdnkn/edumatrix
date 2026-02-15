-- Fix Student Privacy: Make Students Per-Owner Instead of Global
-- This migration reverts the global unique constraint on university_id
-- and restores the per-owner unique constraint (owner_id, university_id)

-- Drop the global unique constraint
ALTER TABLE students DROP CONSTRAINT IF EXISTS students_university_id_key;

-- Add back the per-owner unique constraint
ALTER TABLE students ADD CONSTRAINT students_owner_id_university_id_key 
    UNIQUE (owner_id, university_id);

-- Note: We keep RLS disabled (as per migration 011) for performance
-- Privacy is enforced at the application level by filtering by owner_id

SELECT '✅ Student privacy fixed: Each owner now has their own namespace for university IDs' as status;
