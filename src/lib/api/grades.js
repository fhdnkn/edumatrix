import pb from '../pocketbase';

/**
 * Fetch grade items for a course
 */
export const fetchGradeItems = async (courseId) => {
    try {
        const data = await pb.collection('grade_items').getFullList({
            filter: `course_id = "${courseId}"`,
            sort: 'created',
        });
        return data || [];
    } catch (error) {
        console.error('Error fetching grade items:', error);
        throw error;
    }
};

/**
 * Create a new grade item
 */
export const createGradeItem = async (item) => {
    try {
        const data = await pb.collection('grade_items').create(item);
        return data;
    } catch (error) {
        console.error('Error creating grade item:', error);
        throw error;
    }
};

/**
 * Update a grade item
 */
export const updateGradeItem = async (itemId, updates) => {
    try {
        const data = await pb.collection('grade_items').update(itemId, updates);
        return data;
    } catch (error) {
        console.error('Error updating grade item:', error);
        throw error;
    }
};

/**
 * Delete a grade item
 */
export const deleteGradeItem = async (itemId) => {
    try {
        await pb.collection('grade_items').delete(itemId);
        return true;
    } catch (error) {
        console.error('Error deleting grade item:', error);
        throw error;
    }
};

/**
 * Fetch all student grades for a course
 */
export const fetchStudentGrades = async (courseId) => {
    try {
        // First get grade items for this course
        const gradeItems = await pb.collection('grade_items').getFullList({
            filter: `course_id = "${courseId}"`,
        });

        if (gradeItems.length === 0) return [];

        const itemIds = gradeItems.map(i => `grade_item_id = "${i.id}"`).join(' || ');

        const data = await pb.collection('student_grades').getFullList({
            filter: itemIds,
            expand: 'grade_item_id',
        });

        // Map to match Supabase format
        return (data || []).map(record => ({
            ...record,
            grade_item: record.expand?.grade_item_id || null,
        }));
    } catch (error) {
        console.error('Error fetching student grades:', error);
        throw error;
    }
};

/**
 * Upsert a student grade (Insert or Update)
 */
export const upsertStudentGrade = async (grade) => {
    try {
        // Check if grade already exists
        try {
            const existing = await pb.collection('student_grades').getFullList({
                filter: `student_id = "${grade.student_id}" && grade_item_id = "${grade.grade_item_id}"`,
            });

            if (existing.length > 0) {
                // Update
                const data = await pb.collection('student_grades').update(existing[0].id, grade);
                return data;
            }
        } catch { /* not found */ }

        // Create
        const data = await pb.collection('student_grades').create(grade);
        return data;
    } catch (error) {
        console.error('Error saving student grade:', error);
        throw error;
    }
};
