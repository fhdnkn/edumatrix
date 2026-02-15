import pb from './pocketbase';
import {
    getSyncQueue,
    removeSyncQueueItem,
    markAsSynced,
    getPendingSyncCount
} from './localDataAccess';
import { saveDatabase, getDatabase } from './localDatabase';
import { isElectron } from './electron';

// Sync status
let isSyncing = false;
let syncListeners = [];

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
export const isOnline = () => {
    if (typeof navigator !== 'undefined') {
        return navigator.onLine;
    }
    return true;
};

// Start sync process
export const startSync = async () => {
    if (isSyncing) {
        console.log('⏳ Sync already in progress...');
        return;
    }

    if (!isOnline()) {
        console.log('📴 Offline - sync skipped');
        return;
    }

    isSyncing = true;
    notifySyncListeners({ status: 'syncing', message: 'جاري المزامنة...' });

    try {
        const queue = getSyncQueue();
        console.log(`📤 Syncing ${queue.length} items...`);

        let successCount = 0;
        let errorCount = 0;

        for (const item of queue) {
            try {
                await syncItem(item);
                await removeSyncQueueItem(item.id);
                await markAsSynced(item.table_name, item.record_id);
                successCount++;
            } catch (error) {
                console.error(`❌ Error syncing item ${item.id}:`, error);
                errorCount++;
            }
        }

        await saveDatabase();

        const message = successCount > 0
            ? `✅ تمت مزامنة ${successCount} عنصر`
            : 'لا توجد بيانات للمزامنة';

        notifySyncListeners({
            status: 'complete',
            message,
            successCount,
            errorCount
        });

        console.log(`✅ Sync complete: ${successCount} success, ${errorCount} errors`);

    } catch (error) {
        console.error('❌ Sync failed:', error);
        notifySyncListeners({
            status: 'error',
            message: 'فشلت المزامنة: ' + error.message
        });
    } finally {
        isSyncing = false;
    }
};

// Sync a single item
const syncItem = async (item) => {
    const data = JSON.parse(item.data);
    const { table_name, action, record_id } = item;

    switch (action) {
        case 'insert':
        case 'update':
            await upsertToPocketBase(table_name, data, record_id);
            break;
        case 'delete':
            await deleteFromPocketBase(table_name, record_id);
            break;
        default:
            console.warn(`Unknown action: ${action}`);
    }
};

// Upsert to PocketBase
const upsertToPocketBase = async (tableName, data, recordId) => {
    const tableMap = {
        'survey_results': 'survey_results',
        'courses': 'courses',
        'students': 'students',
        'attendance': 'attendance_records',
    };

    const collectionName = tableMap[tableName];
    if (!collectionName) {
        throw new Error(`Unknown table: ${tableName}`);
    }

    const cleanData = { ...data };
    delete cleanData.synced;
    delete cleanData.sync_status;
    delete cleanData.id; // PocketBase manages IDs

    try {
        // Try to update existing record
        await pb.collection(collectionName).update(recordId, cleanData);
    } catch (error) {
        if (error.status === 404) {
            // Record doesn't exist, create it
            cleanData.id = recordId;
            await pb.collection(collectionName).create(cleanData);
        } else {
            throw error;
        }
    }
};

// Delete from PocketBase
const deleteFromPocketBase = async (tableName, recordId) => {
    const tableMap = {
        'survey_results': 'survey_results',
        'courses': 'courses',
        'students': 'students',
        'attendance': 'attendance_records',
    };

    const collectionName = tableMap[tableName] || tableName;

    try {
        await pb.collection(collectionName).delete(recordId);
    } catch (error) {
        if (error.status !== 404) {
            throw error;
        }
        // Record already deleted, that's fine
    }
};

// Download data from PocketBase to local
export const downloadFromPocketBase = async (tableName, filters = {}) => {
    if (!isOnline()) {
        console.log('📴 Offline - download skipped');
        return [];
    }

    try {
        const filterParts = Object.entries(filters).map(([key, value]) =>
            `${key} = "${value}"`
        );
        const filter = filterParts.join(' && ');

        const data = await pb.collection(tableName).getFullList({
            filter: filter || undefined,
        });

        return data || [];
    } catch (error) {
        console.error(`❌ Error downloading from ${tableName}:`, error);
        return [];
    }
};

// Keep backward compatibility
export const downloadFromSupabase = downloadFromPocketBase;

// Download all data from PocketBase to local (Initial Sync)
export const downloadAllDataToLocal = async (userId = null) => {
    if (!isOnline()) {
        console.log('📴 Offline - initial sync skipped');
        return { success: false, message: 'غير متصل بالإنترنت' };
    }

    const db = getDatabase();
    if (!db) {
        console.log('❌ Database not initialized');
        return { success: false, message: 'قاعدة البيانات غير جاهزة' };
    }

    notifySyncListeners({ status: 'syncing', message: 'جاري تحميل البيانات...' });

    try {
        let totalRecords = 0;

        // Helper function to safely get value or null
        const safeVal = (val) => val !== undefined ? val : null;

        // Download Courses
        console.log('📥 Downloading courses...');
        try {
            const courses = await pb.collection('courses').getFullList();

            if (courses && courses.length > 0) {
                for (const course of courses) {
                    db.run(`
                        INSERT OR REPLACE INTO courses 
                        (id, name, code, instructor, total_students, user_id, created_at, is_active, synced, sync_status)
                        VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, 'synced')
                    `, [
                        safeVal(course.id),
                        safeVal(course.name),
                        safeVal(course.code),
                        safeVal(course.instructor),
                        course.total_students || 0,
                        safeVal(course.owner_id),
                        safeVal(course.created)
                    ]);
                }
                totalRecords += courses.length;
                console.log(`✅ Downloaded ${courses.length} courses`);
            }
        } catch (err) {
            console.warn('⚠️ Could not download courses:', err.message);
        }

        // Download Students
        console.log('📥 Downloading students...');
        try {
            const students = await pb.collection('students').getFullList();

            if (students && students.length > 0) {
                for (const student of students) {
                    db.run(`
                        INSERT OR REPLACE INTO students 
                        (id, name, student_id, email, phone, course_id, user_id, created_at, synced, sync_status)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 'synced')
                    `, [
                        safeVal(student.id),
                        safeVal(student.name),
                        safeVal(student.university_id),
                        safeVal(student.email),
                        safeVal(student.phone),
                        null, // course_id not on students in PocketBase
                        safeVal(student.owner_id),
                        safeVal(student.created)
                    ]);
                }
                totalRecords += students.length;
                console.log(`✅ Downloaded ${students.length} students`);
            }
        } catch (err) {
            console.warn('⚠️ Could not download students:', err.message);
        }

        // Download Survey Results
        console.log('📥 Downloading survey results...');
        try {
            const surveyResults = await pb.collection('survey_results').getFullList();

            if (surveyResults && surveyResults.length > 0) {
                for (const result of surveyResults) {
                    db.run(`
                        INSERT OR REPLACE INTO survey_results 
                        (id, user_id, survey_type, academic_year, semester, department, course_name, course_code, instructor, axis_results, overall_score, created_at, synced, sync_status)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'synced')
                    `, [
                        safeVal(result.id),
                        safeVal(result.created_by),
                        safeVal(result.survey_type),
                        safeVal(result.academic_year),
                        safeVal(result.semester),
                        safeVal(result.department),
                        safeVal(result.course_name),
                        safeVal(result.course_code),
                        safeVal(result.instructor),
                        JSON.stringify(result.axis_results || {}),
                        safeVal(result.overall_score),
                        safeVal(result.created)
                    ]);
                }
                totalRecords += surveyResults.length;
                console.log(`✅ Downloaded ${surveyResults.length} survey results`);
            }
        } catch (err) {
            console.warn('⚠️ Could not download survey results:', err.message);
        }

        await saveDatabase();

        const message = `✅ تم تحميل ${totalRecords} سجل`;
        notifySyncListeners({ status: 'complete', message });
        console.log(message);

        return { success: true, message, totalRecords };

    } catch (error) {
        console.error('❌ Initial sync failed:', error);
        notifySyncListeners({ status: 'error', message: 'فشل تحميل البيانات' });
        return { success: false, message: error.message };
    }
};

// Auto-sync on network change
export const setupAutoSync = () => {
    if (typeof window === 'undefined') return;

    window.addEventListener('online', () => {
        console.log('🌐 Back online - starting sync...');
        notifySyncListeners({ status: 'online', message: 'متصل بالإنترنت' });
        startSync();
    });

    window.addEventListener('offline', () => {
        console.log('📴 Gone offline');
        notifySyncListeners({ status: 'offline', message: 'غير متصل بالإنترنت' });
    });

    // Initial download if online and no local data
    if (isOnline()) {
        setTimeout(async () => {
            const pendingCount = getPendingSyncCount();
            if (pendingCount > 0) {
                console.log(`📤 Found ${pendingCount} pending items, starting sync...`);
                await startSync();
            }
            // Download data from server
            console.log('📥 Starting initial data download...');
            await downloadAllDataToLocal();
        }, 2000);
    }
};

// Get sync status
export const getSyncStatus = () => {
    return {
        isSyncing,
        isOnline: isOnline(),
        pendingCount: getPendingSyncCount()
    };
};
