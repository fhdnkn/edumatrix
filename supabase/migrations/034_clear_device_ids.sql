-- Clear all device IDs and Names from attendance records
-- This allows students to use devices freely again without "same device" restrictions
-- and resets data for clean testing of the new device name feature.

UPDATE attendance_records
SET device_id = NULL,
    device_name = NULL;
