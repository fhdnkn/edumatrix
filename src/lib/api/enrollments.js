import pb from '../pocketbase';

/**
 * Fetch all enrollments for a specific course
 */
export const fetchEnrollments = async (courseId) => {
    try {
        const data = await pb.collection('enrollments').getFullList({
            filter: `course_id = "${courseId}"`,
            expand: 'student_id',
            sort: '-created',
        });

        // Map expanded student data to match Supabase format
        return (data || []).map(record => ({
            ...record,
            student: record.expand?.student_id || null,
        }));
    } catch (error) {
        console.error('Error fetching enrollments:', error);
        throw error;
    }
};

/**
 * Enroll a student in a course
 */
export const enrollStudent = async (courseId, studentId) => {
    try {
        const data = await pb.collection('enrollments').create({
            course_id: courseId,
            student_id: studentId,
        });

        // Fetch with expanded student
        const enriched = await pb.collection('enrollments').getOne(data.id, {
            expand: 'student_id',
        });

        return {
            ...enriched,
            student: enriched.expand?.student_id || null,
        };
    } catch (error) {
        // Handle unique constraint violation (duplicate enrollment)
        if (error.status === 400) {
            try {
                const existingEnrollments = await pb.collection('enrollments').getFullList({
                    filter: `course_id = "${courseId}" && student_id = "${studentId}"`,
                    expand: 'student_id',
                });

                if (existingEnrollments.length > 0) {
                    return {
                        ...existingEnrollments[0],
                        student: existingEnrollments[0].expand?.student_id || null,
                    };
                }
            } catch { /* ignore */ }
        }
        console.error('Error enrolling student:', JSON.stringify(error, null, 2));
        throw error;
    }
};

/**
 * Unenroll a student from a course
 */
export const unenrollStudent = async (enrollmentId) => {
    try {
        await pb.collection('enrollments').delete(enrollmentId);
        return true;
    } catch (error) {
        console.error('Error unenrolling student:', error);
        throw error;
    }
};

/**
 * Bulk enroll multiple students in a course
 */
export const bulkEnrollStudents = async (courseId, studentIds) => {
    try {
        console.log(`[bulkEnrollStudents] Enrolling ${studentIds.length} students in course ${courseId}`);

        const results = [];
        for (const studentId of studentIds) {
            try {
                const data = await pb.collection('enrollments').create({
                    course_id: courseId,
                    student_id: studentId,
                });
                results.push(data);
            } catch (err) {
                // Skip duplicates
                if (err.status !== 400) {
                    console.error(`Error enrolling student ${studentId}:`, err);
                }
            }
        }

        // Fetch with expanded student data
        const enriched = await Promise.all(
            results.map(async (enrollment) => {
                try {
                    const full = await pb.collection('enrollments').getOne(enrollment.id, {
                        expand: 'student_id',
                    });
                    return { ...full, student: full.expand?.student_id || null };
                } catch {
                    return enrollment;
                }
            })
        );

        console.log(`[bulkEnrollStudents] Successfully enrolled ${enriched.length} students`);
        return enriched;
    } catch (error) {
        console.error('[bulkEnrollStudents] Error:', error);
        throw error;
    }
};

/**
 * Check if a student is enrolled in a course
 */
export const isStudentEnrolled = async (courseId, studentId) => {
    try {
        const records = await pb.collection('enrollments').getFullList({
            filter: `course_id = "${courseId}" && student_id = "${studentId}"`,
        });
        return records.length > 0;
    } catch (error) {
        console.error('Error checking enrollment:', error);
        return false;
    }
};
