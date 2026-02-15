/**
 * Offline-First API Layer
 * 
 * This module provides an API that works offline by:
 * 1. Saving data locally first
 * 2. Syncing to PocketBase when online
 * 3. Reading from local DB when offline
 */

import { isOnline } from './syncEngine';
import { isElectron } from './electron';
import { getDatabase } from './localDatabase';
import {
    saveSurveyResultLocal,
    getSurveyResultsLocal,
    saveCourseLocal,
    getCoursesLocal,
    saveStudentLocal,
    getStudentsLocal,
    saveAttendanceLocal,
    getAttendanceLocal,
    getPendingSyncCount
} from './localDataAccess';

// PocketBase imports
import pb from './pocketbase';
import { saveSurveyResult as saveSurveyResultOnline, getSurveyResults as getSurveyResultsOnline } from './api/surveyResults';

/**
 * Check if we should use local database
 */
const useLocalDb = () => {
    // Use local DB if:
    // 1. Running in Electron AND
    // 2. Database is initialized
    return isElectron() && getDatabase() !== null;
};

/**
 * Survey Results API
 */
export const saveSurveyResultOfflineFirst = async (data) => {
    if (useLocalDb()) {
        // Save locally first
        const result = await saveSurveyResultLocal(data);
        console.log('📱 Saved survey result locally');

        // Try to sync immediately if online
        if (isOnline()) {
            try {
                await saveSurveyResultOnline(data);
                console.log('☁️ Also synced to cloud');
            } catch (error) {
                console.log('⏳ Will sync later:', error.message);
            }
        }

        return result;
    } else {
        // Web mode - save directly to PocketBase
        return await saveSurveyResultOnline(data);
    }
};

export const getSurveyResultsOfflineFirst = async (filters = {}) => {
    if (useLocalDb()) {
        // Get from local first
        const localResults = getSurveyResultsLocal(filters);

        // If online, also fetch from PocketBase and merge
        if (isOnline()) {
            try {
                const onlineResults = await getSurveyResultsOnline(filters);
                return mergeResults(localResults, onlineResults);
            } catch (error) {
                console.log('📱 Using local data only:', error.message);
                return localResults;
            }
        }

        return localResults;
    } else {
        return await getSurveyResultsOnline(filters);
    }
};

/**
 * Courses API
 */
export const saveCourseOfflineFirst = async (data) => {
    if (useLocalDb()) {
        const result = await saveCourseLocal(data);
        console.log('📱 Saved course locally');
        return result;
    } else {
        const result = await pb.collection('courses').create(data);
        return result;
    }
};

export const getCoursesOfflineFirst = async (userId = null) => {
    if (useLocalDb()) {
        return getCoursesLocal(userId);
    } else {
        let filter = 'is_active = true';
        if (userId) {
            filter += ` && owner_id = "${userId}"`;
        }
        const data = await pb.collection('courses').getFullList({ filter });
        return data || [];
    }
};

/**
 * Students API
 */
export const saveStudentOfflineFirst = async (data) => {
    if (useLocalDb()) {
        const result = await saveStudentLocal(data);
        console.log('📱 Saved student locally');
        return result;
    } else {
        const result = await pb.collection('students').create(data);
        return result;
    }
};

export const getStudentsOfflineFirst = async (courseId = null) => {
    if (useLocalDb()) {
        return getStudentsLocal(courseId);
    } else {
        let filter = '';
        if (courseId) {
            // Get enrolled students for this course
            const enrollments = await pb.collection('enrollments').getFullList({
                filter: `course_id = "${courseId}"`,
                fields: 'student_id',
            });
            const studentIds = enrollments.map(e => e.student_id);
            if (studentIds.length === 0) return [];
            filter = studentIds.map(id => `id = "${id}"`).join(' || ');
        }
        const data = await pb.collection('students').getFullList({ filter: filter || undefined });
        return data || [];
    }
};

/**
 * Attendance API
 */
export const saveAttendanceOfflineFirst = async (data) => {
    if (useLocalDb()) {
        const result = await saveAttendanceLocal(data);
        console.log('📱 Saved attendance locally');
        return result;
    } else {
        const result = await pb.collection('attendance_records').create(data);
        return result;
    }
};

export const getAttendanceOfflineFirst = async (courseId = null, date = null) => {
    if (useLocalDb()) {
        return getAttendanceLocal(courseId, date);
    } else {
        let filterParts = [];
        if (courseId) {
            filterParts.push(`course_id = "${courseId}"`);
        }
        if (date) {
            filterParts.push(`date = "${date}"`);
        }
        const filter = filterParts.join(' && ');
        const data = await pb.collection('attendance_records').getFullList({ filter: filter || undefined });
        return data || [];
    }
};

/**
 * Utility: Merge local and online results
 */
const mergeResults = (localResults, onlineResults) => {
    const merged = new Map();

    // Add online results first (they are authoritative for synced items)
    onlineResults.forEach(item => {
        merged.set(item.id, item);
    });

    // Add local results (will override if same ID, which is fine for unsynced items)
    localResults.forEach(item => {
        if (!merged.has(item.id) || item.synced === 0) {
            merged.set(item.id, item);
        }
    });

    return Array.from(merged.values());
};

/**
 * Get sync status info
 */
export const getOfflineStatus = () => {
    return {
        isOfflineCapable: isElectron(),
        isOnline: isOnline(),
        pendingSync: useLocalDb() ? getPendingSyncCount() : 0,
        usingLocalDb: useLocalDb()
    };
};
