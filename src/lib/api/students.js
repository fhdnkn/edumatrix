import pb from '../pocketbase';

/**
 * Fetch all students enrolled in courses owned by the current user
 */
export const fetchStudents = async (options = {}) => {
    try {
        const user = pb.authStore.record;
        if (!user) throw new Error('User not authenticated');

        console.log('🔍 Fetching students for user:', user.id);

        // Get all course IDs owned by this user
        const userCourses = await pb.collection('courses').getFullList({
            filter: `owner_id = "${user.id}"`,
            fields: 'id',
        });

        const userCourseIds = userCourses?.map(c => c.id) || [];

        if (userCourseIds.length === 0) {
            return { data: [], count: 0 };
        }

        // If specific courseIds are provided, filter to only those that the user owns
        let targetCourseIds = userCourseIds;
        if (options.courseIds && options.courseIds.length > 0) {
            targetCourseIds = options.courseIds.filter(id => userCourseIds.includes(id));
        }

        // Build filter for enrollments
        const courseFilter = targetCourseIds.map(id => `course_id = "${id}"`).join(' || ');

        // Get enrollments for these courses
        const enrollments = await pb.collection('enrollments').getFullList({
            filter: courseFilter,
            expand: 'student_id,course_id',
        });

        // Get unique student IDs
        const studentIds = [...new Set(enrollments.map(e => e.student_id))];

        if (studentIds.length === 0) {
            return { data: [], count: 0 };
        }

        // Fetch students
        let studentFilter = studentIds.map(id => `id = "${id}"`).join(' || ');

        // Search Filter
        if (options.search) {
            studentFilter = `(${studentFilter}) && (name ~ "${options.search}" || university_id ~ "${options.search}")`;
        }

        const studentOpts = {
            filter: studentFilter,
            sort: 'name',
        };

        let students;
        if (options.page !== undefined && options.limit !== undefined) {
            const result = await pb.collection('students').getList(options.page, options.limit, studentOpts);
            students = result.items;
        } else {
            students = await pb.collection('students').getFullList(studentOpts);
        }

        // Fetch attendance records for these students
        const attendanceFilter = targetCourseIds.map(id => `course_id = "${id}"`).join(' || ');
        let attendanceRecords = [];
        try {
            attendanceRecords = await pb.collection('attendance_records').getFullList({
                filter: attendanceFilter,
            });
        } catch {
            // Attendance records might not exist yet
        }

        // Enrich students with enrollments and attendance
        const filteredData = students.map(student => ({
            ...student,
            enrollments: enrollments
                .filter(e => e.student_id === student.id && userCourseIds.includes(e.course_id))
                .map(e => ({
                    course_id: e.course_id,
                    course: e.expand?.course_id || null,
                })),
            attendance_records: attendanceRecords.filter(a => a.student_id === student.id),
        }));

        return { data: filteredData, count: filteredData.length };
    } catch (error) {
        console.error('Error fetching students:', error);
        throw error;
    }
};

/**
 * Create a new student or return existing one if university_id exists globally
 */
export const createStudent = async (studentData, userId) => {
    try {
        if (!userId) {
            const user = pb.authStore.record;
            if (user) userId = user.id;
        }

        // First check if student with this university_id already exists globally
        try {
            const existingStudents = await pb.collection('students').getFullList({
                filter: `university_id = "${studentData.university_id}"`,
            });

            if (existingStudents.length > 0) {
                console.log('📎 Student already exists globally:', existingStudents[0].university_id);
                return existingStudents[0];
            }
        } catch {
            // No existing student found
        }

        // Student doesn't exist, create new one
        const data = await pb.collection('students').create({
            name: studentData.name,
            university_id: studentData.university_id,
            owner_id: userId,
        });

        console.log('✅ Created new student:', data.university_id);
        return data;
    } catch (error) {
        // Handle unique constraint violation
        if (error.status === 400) {
            try {
                const raceStudents = await pb.collection('students').getFullList({
                    filter: `university_id = "${studentData.university_id}"`,
                });
                if (raceStudents.length > 0) return raceStudents[0];
            } catch { /* ignore */ }
        }
        console.error('Error creating student:', JSON.stringify(error, null, 2));
        throw error;
    }
};

/**
 * Update an existing student
 */
export const updateStudent = async (studentId, updates) => {
    try {
        const data = await pb.collection('students').update(studentId, updates);
        return data;
    } catch (error) {
        console.error('Error updating student:', error);
        throw error;
    }
};

/**
 * Delete a student
 */
export const deleteStudent = async (studentId) => {
    try {
        await pb.collection('students').delete(studentId);
        return true;
    } catch (error) {
        console.error('Error deleting student:', error);
        throw error;
    }
};

/**
 * Search students by name or university ID
 */
export const searchStudents = async (query) => {
    try {
        const data = await pb.collection('students').getFullList({
            filter: `name ~ "${query}" || university_id ~ "${query}"`,
            sort: 'name',
        });
        return data || [];
    } catch (error) {
        console.error('Error searching students:', error);
        throw error;
    }
};

/**
 * Bulk create students
 */
export const bulkCreateStudents = async (studentsData, userId) => {
    try {
        if (!userId) {
            const user = pb.authStore.record;
            if (user) userId = user.id;
        }

        if (!userId) {
            throw new Error('User not authenticated - cannot create students');
        }

        console.log(`[bulkCreateStudents] Starting bulk creation of ${studentsData.length} students`);

        // Extract all university_ids from input
        const universityIds = studentsData.map(s => String(s.university_id));

        // Find which students already exist globally
        const idFilter = universityIds.map(id => `university_id = "${id}"`).join(' || ');
        let existingStudents = [];
        try {
            existingStudents = await pb.collection('students').getFullList({
                filter: idFilter,
            });
        } catch { /* none found */ }

        const existingMap = new Map(
            (existingStudents || []).map(s => [s.university_id, s])
        );

        // Separate new students from existing ones
        const newStudentsData = studentsData.filter(
            s => !existingMap.has(String(s.university_id))
        );

        console.log(`[bulkCreateStudents] Found ${existingMap.size} existing, ${newStudentsData.length} new`);

        let createdStudents = [];

        // Insert only new students (one by one since PocketBase doesn't support bulk insert)
        for (const s of newStudentsData) {
            try {
                const created = await pb.collection('students').create({
                    name: s.name,
                    university_id: String(s.university_id),
                    owner_id: userId,
                });
                createdStudents.push(created);
            } catch (err) {
                console.error(`[bulkCreateStudents] Error creating student ${s.university_id}:`, err);
            }
        }

        // Combine existing and newly created students
        const allStudents = [...Array.from(existingMap.values()), ...createdStudents];

        console.log(`[bulkCreateStudents] Total students: ${allStudents.length}`);
        return allStudents;
    } catch (error) {
        console.error('[bulkCreateStudents] Error:', error);
        throw error;
    }
};

/**
 * Unlink a specific device from a student
 */
export const unlinkDevice = async (studentId, deviceId) => {
    try {
        await pb.collection('students').update(studentId, { device_id: null });
        return true;
    } catch (error) {
        console.error('Error unlinking device:', error);
        throw error;
    }
};
