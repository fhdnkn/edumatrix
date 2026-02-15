import { getDatabase, saveDatabase, generateId } from './localDatabase';

// ==================== SURVEY RESULTS ====================

export const saveSurveyResultLocal = async (data) => {
    const db = getDatabase();
    if (!db) throw new Error('Database not initialized');

    const id = data.id || generateId();
    const now = new Date().toISOString();

    const stmt = db.prepare(`
        INSERT OR REPLACE INTO survey_results 
        (id, user_id, survey_type, academic_year, semester, department, 
         course_name, course_code, instructor, axis_results, overall_score, 
         created_at, synced, sync_status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'pending')
    `);

    stmt.run([
        id,
        data.user_id || null,
        data.survey_type,
        data.academic_year || null,
        data.semester || null,
        data.department || null,
        data.course_name || null,
        data.course_code || null,
        data.instructor || null,
        JSON.stringify(data.axis_results || {}),
        data.overall_score || null,
        now
    ]);

    stmt.free();

    // Add to sync queue
    await addToSyncQueue('survey_results', id, 'insert', data);

    await saveDatabase();

    return { id, ...data };
};

export const getSurveyResultsLocal = (filters = {}) => {
    const db = getDatabase();
    if (!db) return [];

    let query = 'SELECT * FROM survey_results WHERE 1=1';
    const params = [];

    if (filters.survey_type) {
        query += ' AND survey_type = ?';
        params.push(filters.survey_type);
    }
    if (filters.department) {
        query += ' AND department = ?';
        params.push(filters.department);
    }
    if (filters.academic_year) {
        query += ' AND academic_year = ?';
        params.push(filters.academic_year);
    }

    query += ' ORDER BY created_at DESC';

    const results = db.exec(query, params);
    return parseResults(results);
};

// ==================== COURSES ====================

export const saveCourseLocal = async (data) => {
    const db = getDatabase();
    if (!db) throw new Error('Database not initialized');

    const id = data.id || generateId();
    const now = new Date().toISOString();

    const stmt = db.prepare(`
        INSERT OR REPLACE INTO courses 
        (id, name, code, instructor, total_students, user_id, created_at, is_active, synced, sync_status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'pending')
    `);

    stmt.run([
        id,
        data.name,
        data.code || null,
        data.instructor || null,
        data.total_students || 0,
        data.user_id || null,
        now,
        data.is_active !== false ? 1 : 0
    ]);

    stmt.free();

    await addToSyncQueue('courses', id, 'insert', data);
    await saveDatabase();

    return { id, ...data };
};

export const getCoursesLocal = (userId = null) => {
    const db = getDatabase();
    if (!db) return [];

    let query = 'SELECT * FROM courses WHERE is_active = 1';
    const params = [];

    if (userId) {
        query += ' AND user_id = ?';
        params.push(userId);
    }

    query += ' ORDER BY created_at DESC';

    const results = db.exec(query, params);
    return parseResults(results);
};

// ==================== STUDENTS ====================

export const saveStudentLocal = async (data) => {
    const db = getDatabase();
    if (!db) throw new Error('Database not initialized');

    const id = data.id || generateId();
    const now = new Date().toISOString();

    const stmt = db.prepare(`
        INSERT OR REPLACE INTO students 
        (id, name, student_id, email, phone, course_id, user_id, created_at, synced, sync_status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'pending')
    `);

    stmt.run([
        id,
        data.name,
        data.student_id || null,
        data.email || null,
        data.phone || null,
        data.course_id || null,
        data.user_id || null,
        now
    ]);

    stmt.free();

    await addToSyncQueue('students', id, 'insert', data);
    await saveDatabase();

    return { id, ...data };
};

export const getStudentsLocal = (courseId = null) => {
    const db = getDatabase();
    if (!db) return [];

    let query = 'SELECT * FROM students WHERE 1=1';
    const params = [];

    if (courseId) {
        query += ' AND course_id = ?';
        params.push(courseId);
    }

    query += ' ORDER BY name ASC';

    const results = db.exec(query, params);
    return parseResults(results);
};

// ==================== ATTENDANCE ====================

export const saveAttendanceLocal = async (data) => {
    const db = getDatabase();
    if (!db) throw new Error('Database not initialized');

    const id = data.id || generateId();
    const now = new Date().toISOString();

    const stmt = db.prepare(`
        INSERT OR REPLACE INTO attendance 
        (id, student_id, course_id, date, status, notes, user_id, created_at, synced, sync_status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'pending')
    `);

    stmt.run([
        id,
        data.student_id,
        data.course_id,
        data.date || now.split('T')[0],
        data.status || 'present',
        data.notes || null,
        data.user_id || null,
        now
    ]);

    stmt.free();

    await addToSyncQueue('attendance', id, 'insert', data);
    await saveDatabase();

    return { id, ...data };
};

export const getAttendanceLocal = (courseId = null, date = null) => {
    const db = getDatabase();
    if (!db) return [];

    let query = 'SELECT * FROM attendance WHERE 1=1';
    const params = [];

    if (courseId) {
        query += ' AND course_id = ?';
        params.push(courseId);
    }
    if (date) {
        query += ' AND date = ?';
        params.push(date);
    }

    query += ' ORDER BY created_at DESC';

    const results = db.exec(query, params);
    return parseResults(results);
};

// ==================== SYNC QUEUE ====================

export const addToSyncQueue = async (tableName, recordId, action, data) => {
    const db = getDatabase();
    if (!db) return;

    const stmt = db.prepare(`
        INSERT INTO sync_queue (table_name, record_id, action, data, created_at)
        VALUES (?, ?, ?, ?, datetime('now'))
    `);

    stmt.run([tableName, recordId, action, JSON.stringify(data)]);
    stmt.free();

    await saveDatabase();
};

export const getSyncQueue = () => {
    const db = getDatabase();
    if (!db) return [];

    const results = db.exec('SELECT * FROM sync_queue ORDER BY created_at ASC');
    return parseResults(results);
};

export const removeSyncQueueItem = async (id) => {
    const db = getDatabase();
    if (!db) return;

    db.run('DELETE FROM sync_queue WHERE id = ?', [id]);
    await saveDatabase();
};

export const markAsSynced = async (tableName, recordId) => {
    const db = getDatabase();
    if (!db) return;

    db.run(`UPDATE ${tableName} SET synced = 1, sync_status = 'synced' WHERE id = ?`, [recordId]);
    await saveDatabase();
};

// ==================== UTILITIES ====================

// Parse SQL.js results to array of objects
const parseResults = (results) => {
    if (!results || results.length === 0) return [];

    const [result] = results;
    const { columns, values } = result;

    return values.map(row => {
        const obj = {};
        columns.forEach((col, idx) => {
            let value = row[idx];
            // Parse JSON fields
            if (col === 'axis_results' && value) {
                try {
                    value = JSON.parse(value);
                } catch (e) {
                    // Keep as string if parsing fails
                }
            }
            obj[col] = value;
        });
        return obj;
    });
};

// Get pending sync count
export const getPendingSyncCount = () => {
    const db = getDatabase();
    if (!db) return 0;

    const results = db.exec('SELECT COUNT(*) as count FROM sync_queue');
    if (results.length > 0 && results[0].values.length > 0) {
        return results[0].values[0][0];
    }
    return 0;
};

// Clear all local data (for testing/reset)
export const clearAllLocalData = async () => {
    const db = getDatabase();
    if (!db) return;

    db.run('DELETE FROM sync_queue');
    db.run('DELETE FROM attendance');
    db.run('DELETE FROM students');
    db.run('DELETE FROM courses');
    db.run('DELETE FROM survey_results');

    await saveDatabase();
};
