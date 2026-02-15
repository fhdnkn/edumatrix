import pb from '../pocketbase';

/**
 * Fetch all courses for the current user
 * Includes courses owned by user or where user is a collaborator
 */
export const fetchCourses = async (userId) => {
    try {
        if (!userId) {
            const user = pb.authStore.record;
            userId = user?.id;
        }
        if (!userId) return [];

        // Get courses owned by user OR where user is a collaborator
        const records = await pb.collection('courses').getFullList({
            filter: `owner_id = "${userId}" || collaborators ~ "${userId}"`,
            sort: '-created',
        });

        // Fetch enrollment counts
        if (records && records.length > 0) {
            const enrichedCourses = await Promise.all(
                records.map(async (course) => {
                    try {
                        const enrollments = await pb.collection('enrollments').getFullList({
                            filter: `course_id = "${course.id}"`,
                            fields: 'id',
                        });
                        return {
                            ...course,
                            enrollments: [{ count: enrollments.length }]
                        };
                    } catch {
                        return { ...course, enrollments: [{ count: 0 }] };
                    }
                })
            );
            return enrichedCourses;
        }

        return records || [];
    } catch (error) {
        console.error('Error fetching courses:', error);
        throw error;
    }
};

/**
 * Create a new course
 */
export const createCourse = async (courseData, userId) => {
    try {
        const data = await pb.collection('courses').create({
            name: courseData.name,
            code: courseData.code,
            department: courseData.department || null,
            owner_id: userId,
            collaborators: courseData.collaborators || [],
            attendance_weights: courseData.settings?.weights || { lecture: 1, section: 1, lab: 1 },
            warning_thresholds: courseData.settings?.thresholds || { warning1: 2, warning2: 4, deprivation: 6 },
            structure: courseData.settings?.structure || 'lecture_section',
            grading_rules: courseData.settings?.gradingRules || { quiz: { method: 'sum', count: 0 }, assignment: { method: 'sum', count: 0 } },
            category_caps: courseData.settings?.categoryCaps || { quiz: 10, assignment: 10, project: 20, midterm: 20, final: 40, bonus: 5 },
            start_dates: courseData.settings?.startDates || {}
        });

        return data;
    } catch (error) {
        console.error('Error creating course:', error);
        throw error;
    }
};

/**
 * Update an existing course
 */
export const updateCourse = async (courseId, updates) => {
    try {
        console.log('=== updateCourse API ===');
        console.log('courseId:', courseId);
        console.log('updates:', updates);

        const data = await pb.collection('courses').update(courseId, {
            ...(updates.attendance_weights && { attendance_weights: updates.attendance_weights }),
            ...(updates.warning_thresholds && { warning_thresholds: updates.warning_thresholds }),
            ...(updates.category_caps && { category_caps: updates.category_caps }),
            ...(updates.grading_rules && { grading_rules: updates.grading_rules }),
            ...(updates.structure && { structure: updates.structure }),
            ...(updates.start_dates && { start_dates: updates.start_dates }),
            ...(updates.pdf_settings && { pdf_settings: updates.pdf_settings }),
            ...(updates.smart_pin !== undefined && { smart_pin: updates.smart_pin }),
        });

        console.log('✅ Course updated:', data);
        return data;
    } catch (error) {
        console.error('Error updating course:', error);
        throw error;
    }
};

/**
 * Delete a course
 */
export const deleteCourse = async (courseId) => {
    try {
        await pb.collection('courses').delete(courseId);
        return true;
    } catch (error) {
        console.error('Error deleting course:', error);
        throw error;
    }
};

/**
 * Get a single course by ID
 */
export const getCourse = async (courseId) => {
    try {
        const data = await pb.collection('courses').getOne(courseId);
        return data;
    } catch (error) {
        console.error('Error fetching course:', error);
        throw error;
    }
};

/**
 * Update Google Drive folder data for a course
 */
export const updateCourseDriveFolder = async (courseId, driveFolderData) => {
    try {
        const data = await pb.collection('courses').update(courseId, {
            drive_folder_data: driveFolderData
        });
        return data;
    } catch (error) {
        console.error('Error updating course drive folder:', error);
        throw error;
    }
};
