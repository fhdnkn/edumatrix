-- Unlink ALL devices from ALL students
-- This is useful when resetting the system or after a major update to device fingerprinting logic

-- 1. Clear device binding from Students table
UPDATE students
SET device_id = NULL;

-- 2. Clear device history from Attendance Records (Optional, but recommended for clean slate)
UPDATE attendance_records
SET device_id = NULL,
    device_name = NULL;

SELECT 'All devices have been unlinked successfully' as status;
