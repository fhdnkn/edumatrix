import AsyncStorage from '@react-native-async-storage/async-storage';

const PENDING_ATTENDANCE_KEY = '@pending_attendance';
const SYNCED_ATTENDANCE_KEY = '@synced_attendance';

/**
 * Offline Storage Module for Mobile App
 * Handles local storage of attendance data when offline
 */

// Get all pending attendance records
export const getPendingAttendance = async () => {
    try {
        const data = await AsyncStorage.getItem(PENDING_ATTENDANCE_KEY);
        return data ? JSON.parse(data) : [];
    } catch (error) {
        console.error('Error getting pending attendance:', error);
        return [];
    }
};

// Save attendance to pending queue
export const savePendingAttendance = async (attendanceData) => {
    try {
        const pending = await getPendingAttendance();

        // Add unique ID and timestamp
        const newRecord = {
            ...attendanceData,
            localId: Date.now().toString(),
            createdAt: new Date().toISOString(),
            synced: false
        };

        pending.push(newRecord);
        await AsyncStorage.setItem(PENDING_ATTENDANCE_KEY, JSON.stringify(pending));

        console.log('✅ Attendance saved locally:', newRecord.localId);
        return { success: true, record: newRecord };
    } catch (error) {
        console.error('Error saving pending attendance:', error);
        return { success: false, error: error.message };
    }
};

// Remove a synced record from pending queue
export const removePendingAttendance = async (localId) => {
    try {
        const pending = await getPendingAttendance();
        const filtered = pending.filter(item => item.localId !== localId);
        await AsyncStorage.setItem(PENDING_ATTENDANCE_KEY, JSON.stringify(filtered));
        console.log('✅ Removed pending attendance:', localId);
        return true;
    } catch (error) {
        console.error('Error removing pending attendance:', error);
        return false;
    }
};

// Get pending count
export const getPendingCount = async () => {
    try {
        const pending = await getPendingAttendance();
        return pending.length;
    } catch (error) {
        return 0;
    }
};

// Save synced attendance history (optional - for offline viewing)
export const saveSyncedAttendance = async (record) => {
    try {
        const synced = await getSyncedAttendance();
        synced.push({
            ...record,
            syncedAt: new Date().toISOString()
        });

        // Keep only last 100 records
        if (synced.length > 100) {
            synced.splice(0, synced.length - 100);
        }

        await AsyncStorage.setItem(SYNCED_ATTENDANCE_KEY, JSON.stringify(synced));
    } catch (error) {
        console.error('Error saving synced attendance:', error);
    }
};

// Get synced attendance history
export const getSyncedAttendance = async () => {
    try {
        const data = await AsyncStorage.getItem(SYNCED_ATTENDANCE_KEY);
        return data ? JSON.parse(data) : [];
    } catch (error) {
        return [];
    }
};

// Clear all pending attendance (use with caution)
export const clearPendingAttendance = async () => {
    try {
        await AsyncStorage.removeItem(PENDING_ATTENDANCE_KEY);
        console.log('🗑️ Cleared all pending attendance');
        return true;
    } catch (error) {
        console.error('Error clearing pending attendance:', error);
        return false;
    }
};

// Check if a specific attendance exists in pending
export const attendanceExistsInPending = async (courseId, sessionType, sessionNumber, studentId) => {
    try {
        const pending = await getPendingAttendance();
        return pending.some(item =>
            item.courseId === courseId &&
            item.sessionType === sessionType &&
            item.sessionNumber === sessionNumber &&
            item.studentId === studentId
        );
    } catch (error) {
        return false;
    }
};

export default {
    getPendingAttendance,
    savePendingAttendance,
    removePendingAttendance,
    getPendingCount,
    saveSyncedAttendance,
    getSyncedAttendance,
    clearPendingAttendance,
    attendanceExistsInPending
};
