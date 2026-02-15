import NetInfo from '@react-native-community/netinfo';
import { supabase } from './supabase';
import {
    getPendingAttendance,
    removePendingAttendance,
    saveSyncedAttendance,
    getPendingCount
} from './offlineStorage';

/**
 * Sync Engine for Mobile App
 * Handles synchronization of offline attendance with Supabase
 */

let isSyncing = false;
let syncListeners = [];
let networkUnsubscribe = null;

// Add sync status listener
export const addSyncListener = (callback) => {
    syncListeners.push(callback);
    return () => {
        syncListeners = syncListeners.filter(cb => cb !== callback);
    };
};

// Notify all listeners
const notifySyncListeners = (status) => {
    syncListeners.forEach(cb => cb(status));
};

// Check if online
export const isOnline = async () => {
    try {
        const state = await NetInfo.fetch();
        console.log('🌐 Network state:', state);
        // isInternetReachable can be null, so we check for both connected and reachable
        // If isInternetReachable is null, we assume online if isConnected is true
        const connected = state.isConnected === true;
        const reachable = state.isInternetReachable !== false;
        return connected && reachable;
    } catch (error) {
        console.error('Network check error:', error);
        return true; // Assume online on error to try the request
    }
};

// Sync a single attendance record
const syncAttendanceRecord = async (record) => {
    try {
        const { data: rpcResponse, error: rpcError } = await supabase.rpc('submit_attendance_mobile', {
            p_university_id: record.studentId,
            p_course_id: record.courseId,
            p_session_type: record.sessionType,
            p_session_number: record.sessionNumber,
            p_device_info: record.deviceId,
            p_device_name: record.deviceName || 'Unknown Device',
            p_ip_address: 'mobile-app-offline-sync',
            p_location: null
        });

        if (rpcError) {
            console.error('Sync RPC Error:', rpcError);
            // Don't remove if it's a temporary error
            if (rpcError.code === '42501') {
                // Permission error - remove as it won't work
                return { success: false, shouldRemove: true, error: rpcError.message };
            }
            return { success: false, shouldRemove: false, error: rpcError.message };
        }

        return { success: true, response: rpcResponse };
    } catch (error) {
        console.error('Sync Error:', error);
        return { success: false, shouldRemove: false, error: error.message };
    }
};

// Start sync process
export const startSync = async () => {
    if (isSyncing) {
        console.log('⏳ Sync already in progress...');
        return { success: false, message: 'Sync already in progress' };
    }

    const online = await isOnline();
    if (!online) {
        console.log('📴 Offline - sync skipped');
        return { success: false, message: 'Offline' };
    }

    isSyncing = true;
    notifySyncListeners({ status: 'syncing', message: 'جاري المزامنة...' });

    try {
        const pending = await getPendingAttendance();
        console.log(`📤 Syncing ${pending.length} records...`);

        let successCount = 0;
        let errorCount = 0;
        let syncedSessions = [];

        for (const record of pending) {
            const result = await syncAttendanceRecord(record);

            if (result.success || result.shouldRemove) {
                await removePendingAttendance(record.localId);
                if (result.success) {
                    await saveSyncedAttendance(record);
                    successCount++;
                    if (record.sessionNumber) {
                        syncedSessions.push(record.sessionNumber);
                    }
                }
            } else {
                errorCount++;
            }
        }

        const remainingCount = await getPendingCount();

        const message = successCount > 0
            ? `✅ تمت مزامنة ${successCount} سجل`
            : 'لا توجد بيانات للمزامنة';

        notifySyncListeners({
            status: 'complete',
            message,
            successCount,
            errorCount,
            pendingCount: remainingCount,
            syncedSessions // Pass the list of synced sessions
        });

        console.log(`✅ Sync complete: ${successCount} success, ${errorCount} errors, ${remainingCount} remaining`);

        return { success: true, successCount, errorCount, remainingCount };

    } catch (error) {
        console.error('❌ Sync failed:', error);
        notifySyncListeners({
            status: 'error',
            message: 'فشلت المزامنة'
        });
        return { success: false, error: error.message };
    } finally {
        isSyncing = false;
    }
};

// Setup auto-sync on network change
export const setupAutoSync = () => {
    // Unsubscribe from previous listener if exists
    if (networkUnsubscribe) {
        networkUnsubscribe();
    }

    networkUnsubscribe = NetInfo.addEventListener(state => {
        console.log('📡 Network state changed:', state.isConnected ? 'Online' : 'Offline');

        if (state.isConnected && state.isInternetReachable) {
            notifySyncListeners({ status: 'online', message: 'متصل بالإنترنت' });

            // Auto-sync when back online
            getPendingCount().then(count => {
                if (count > 0) {
                    console.log(`📤 Found ${count} pending items, starting sync...`);
                    startSync();
                }
            });
        } else {
            notifySyncListeners({ status: 'offline', message: 'غير متصل بالإنترنت' });
        }
    });

    console.log('✅ Auto-sync setup complete');
    return networkUnsubscribe;
};

// Cleanup
export const cleanupSync = () => {
    if (networkUnsubscribe) {
        networkUnsubscribe();
        networkUnsubscribe = null;
    }
    syncListeners = [];
};

// Get current sync status
export const getSyncStatus = async () => {
    const online = await isOnline();
    const pendingCount = await getPendingCount();

    return {
        isSyncing,
        isOnline: online,
        pendingCount
    };
};

export default {
    addSyncListener,
    isOnline,
    startSync,
    setupAutoSync,
    cleanupSync,
    getSyncStatus
};
