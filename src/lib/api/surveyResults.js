import pb from '../pocketbase';
import { getEffectiveUserId } from '../impersonation';

/**
 * Save survey results to the database
 */
export const saveSurveyResult = async (data) => {
    const userId = await getEffectiveUserId();

    const result = await pb.collection('survey_results').create({
        survey_type: data.survey_type,
        academic_year: data.academic_year,
        semester: data.semester,
        department: data.department,
        program: data.program || null,
        course_name: data.course_name || null,
        course_code: data.course_code || null,
        instructor: data.instructor || null,
        axis_results: data.axis_results,
        total_respondents: data.total_respondents || null,
        participation_rate: data.participation_rate || null,
        overall_score: data.overall_score || null,
        created_by: userId
    });

    return result;
};

/**
 * Get survey results with filters
 */
export const getSurveyResults = async (filters = {}) => {
    let filterParts = [];

    if (filters.survey_type) {
        filterParts.push(`survey_type = "${filters.survey_type}"`);
    }
    if (filters.department) {
        filterParts.push(`department = "${filters.department}"`);
    }
    if (filters.academic_years && filters.academic_years.length > 0) {
        const yearFilter = filters.academic_years.map(y => `academic_year = "${y}"`).join(' || ');
        filterParts.push(`(${yearFilter})`);
    }
    if (filters.semester) {
        filterParts.push(`semester = "${filters.semester}"`);
    }
    if (filters.course_code) {
        filterParts.push(`course_code = "${filters.course_code}"`);
    }

    const data = await pb.collection('survey_results').getFullList({
        filter: filterParts.length > 0 ? filterParts.join(' && ') : '',
        sort: '-created',
    });

    return data || [];
};

/**
 * Get survey results for 3-year comparison report
 */
export const getSurveyResultsForComparison = async (department, survey_type, years) => {
    const yearFilter = years.map(y => `academic_year = "${y}"`).join(' || ');

    const data = await pb.collection('survey_results').getFullList({
        filter: `department = "${department}" && survey_type = "${survey_type}" && (${yearFilter})`,
        sort: 'course_name',
    });

    // Group by course_code
    const grouped = {};
    (data || []).forEach(result => {
        const key = result.course_code || result.course_name;
        if (!grouped[key]) {
            grouped[key] = {
                course_name: result.course_name,
                course_code: result.course_code,
                years: {}
            };
        }
        grouped[key].years[result.academic_year] = result.axis_results;
    });

    return grouped;
};

/**
 * Check if a survey result already exists
 */
export const surveyResultExists = async (survey_type, academic_year, semester, course_code) => {
    try {
        const records = await pb.collection('survey_results').getFullList({
            filter: `survey_type = "${survey_type}" && academic_year = "${academic_year}" && semester = "${semester}" && course_code = "${course_code}"`,
        });
        return records.length > 0;
    } catch (error) {
        console.error('Error checking survey result:', error);
        return false;
    }
};

/**
 * Delete a survey result
 */
export const deleteSurveyResult = async (id) => {
    await pb.collection('survey_results').delete(id);
};

/**
 * Get unique departments from survey results
 */
export const getUniqueDepartments = async () => {
    const data = await pb.collection('survey_results').getFullList({
        fields: 'department',
        sort: 'department',
    });

    const unique = [...new Set((data || []).map(d => d.department))];
    return unique;
};

/**
 * Get unique academic years from survey results
 */
export const getUniqueAcademicYears = async () => {
    const data = await pb.collection('survey_results').getFullList({
        fields: 'academic_year',
        sort: '-academic_year',
    });

    const unique = [...new Set((data || []).map(d => d.academic_year))];
    return unique;
};
