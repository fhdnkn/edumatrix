import pb from '../pocketbase';

/**
 * Fetch all attendance records for a specific course
 */
export const fetchAttendanceRecords = async (courseId) => {
    try {
        const data = await pb.collection('attendance_records').getFullList({
            filter: `course_id = "${courseId}"`,
            expand: 'student_id',
            sort: '-date',
        });

        // Map expanded student data to match Supabase format
        return (data || []).map(record => ({
            ...record,
            student: record.expand?.student_id || null,
        }));
    } catch (error) {
        console.error('Error fetching attendance records:', error);
        throw error;
    }
};

/**
 * Mark attendance for a student
 */
export const markAttendance = async (record) => {
    try {
        const data = await pb.collection('attendance_records').create({
            course_id: record.course_id,
            student_id: record.student_id,
            date: record.date,
            status: record.status,
            type: record.type,
            session_number: record.session_number,
            device_id: record.device_id || record.device_info || null,
            device_name: record.device_name || null,
            location: record.location || null,
            ip_address: record.ip_address || null
        });

        // Fetch with expanded student
        const enriched = await pb.collection('attendance_records').getOne(data.id, {
            expand: 'student_id',
        });

        return {
            ...enriched,
            student: enriched.expand?.student_id || null,
        };
    } catch (error) {
        console.error('Error marking attendance:', error);
        throw error;
    }
};

/**
 * Update attendance status
 */
export const updateAttendanceStatus = async (recordId, status, notes = null) => {
    try {
        const data = await pb.collection('attendance_records').update(recordId, { status });
        return data;
    } catch (error) {
        console.error('Error updating attendance status:', error);
        throw error;
    }
};

/**
 * Delete an attendance record
 */
export const deleteAttendanceRecord = async (recordId) => {
    try {
        await pb.collection('attendance_records').delete(recordId);
        return 1;
    } catch (error) {
        console.error('Error deleting attendance record:', error);
        throw error;
    }
};

/**
 * Delete attendance by composite key (fallback)
 */
export const deleteAttendanceByComposite = async ({ course_id, student_id, type, session_number }) => {
    try {
        const records = await pb.collection('attendance_records').getFullList({
            filter: `course_id = "${course_id}" && student_id = "${student_id}" && type = "${type}" && session_number = ${session_number}`,
        });

        let count = 0;
        for (const record of records) {
            await pb.collection('attendance_records').delete(record.id);
            count++;
        }
        return count;
    } catch (error) {
        console.error('Error deleting attendance by composite:', error);
        throw error;
    }
};

/**
 * Delete attendance securely (replaces RPC)
 */
export const deleteAttendanceSecure = async (recordId) => {
    try {
        await pb.collection('attendance_records').delete(recordId);
        return true;
    } catch (error) {
        console.error('Error deleting attendance securely:', error);
        throw error;
    }
};

/**
 * Delete attendance by composite key securely (replaces RPC)
 */
export const deleteAttendanceCompositeSecure = async ({ course_id, student_id, type, session_number }) => {
    return deleteAttendanceByComposite({ course_id, student_id, type, session_number });
};

/**
 * Unenroll students from course and delete their attendance records
 */
export const unenrollStudentsFromCourse = async (courseId, studentIds) => {
    try {
        let attendanceDeleted = 0;
        let enrollmentsDeleted = 0;

        for (const studentId of studentIds) {
            // Delete attendance records
            try {
                const attendanceRecords = await pb.collection('attendance_records').getFullList({
                    filter: `course_id = "${courseId}" && student_id = "${studentId}"`,
                });
                for (const record of attendanceRecords) {
                    await pb.collection('attendance_records').delete(record.id);
                    attendanceDeleted++;
                }
            } catch { /* no records */ }

            // Delete enrollment
            try {
                const enrollments = await pb.collection('enrollments').getFullList({
                    filter: `course_id = "${courseId}" && student_id = "${studentId}"`,
                });
                for (const enrollment of enrollments) {
                    await pb.collection('enrollments').delete(enrollment.id);
                    enrollmentsDeleted++;
                }
            } catch { /* no enrollment */ }
        }

        return { attendance_deleted: attendanceDeleted, enrollments_deleted: enrollmentsDeleted };
    } catch (error) {
        console.error('Error unenrolling students:', error);
        throw error;
    }
};

/**
 * Check if attendance is already marked for a student in a session
 */
export const isAttendanceMarked = async (courseId, studentId, sessionType, sessionNumber) => {
    try {
        const records = await pb.collection('attendance_records').getFullList({
            filter: `course_id = "${courseId}" && student_id = "${studentId}" && type = "${sessionType}" && session_number = ${sessionNumber}`,
        });
        return records.length > 0;
    } catch (error) {
        console.error('Error checking attendance:', error);
        return false;
    }
};

/**
 * Bulk mark attendance for multiple students (for auto-absent feature)
 */
export const bulkMarkAttendance = async (records) => {
    try {
        const created = [];
        for (const record of records) {
            const data = await pb.collection('attendance_records').create(record);
            created.push(data);
        }

        // Fetch with expanded student data
        const enriched = await Promise.all(
            created.map(async (record) => {
                try {
                    const full = await pb.collection('attendance_records').getOne(record.id, {
                        expand: 'student_id',
                    });
                    return { ...full, student: full.expand?.student_id || null };
                } catch {
                    return record;
                }
            })
        );

        return enriched;
    } catch (error) {
        console.error('Error bulk marking attendance:', error);
        throw error;
    }
};

/**
 * Get attendance summary for a course
 */
export const getAttendanceSummary = async (courseId) => {
    try {
        const data = await pb.collection('attendance_records').getFullList({
            filter: `course_id = "${courseId}"`,
            fields: 'student_id,status,type',
        });
        return data || [];
    } catch (error) {
        console.error('Error getting attendance summary:', error);
        throw error;
    }
};
