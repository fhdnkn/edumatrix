import initSqlJs from 'sql.js';
import localforage from 'localforage';

// Database instance
let db = null;
let SQL = null;

// LocalForage instance for storing the database file
const dbStorage = localforage.createInstance({
    name: 'edumatrix-db',
    storeName: 'database',
});

// Sync queue storage
const syncQueueStorage = localforage.createInstance({
    name: 'edumatrix-sync',
    storeName: 'queue',
});

// Initialize the database
export const initDatabase = async () => {
    if (db) return db;

    try {
        // Initialize SQL.js
        SQL = await initSqlJs({
            // Load the wasm file from CDN
            locateFile: file => `https://sql.js.org/dist/${file}`
        });

        // Try to load existing database from storage
        const savedDb = await dbStorage.getItem('database');

        if (savedDb) {
            db = new SQL.Database(new Uint8Array(savedDb));
            console.log('✅ Loaded existing database from storage');
        } else {
            db = new SQL.Database();
            console.log('✅ Created new database');
            await createTables();
        }

        return db;
    } catch (error) {
        console.error('❌ Error initializing database:', error);
        throw error;
    }
};

// Save database to persistent storage
export const saveDatabase = async () => {
    if (!db) return;

    try {
        const data = db.export();
        const buffer = new Uint8Array(data);
        await dbStorage.setItem('database', buffer);
        console.log('💾 Database saved to storage');
    } catch (error) {
        console.error('❌ Error saving database:', error);
    }
};

// Create tables (matching Supabase schema)
const createTables = async () => {
    const queries = [
        // Survey Results Table
        `CREATE TABLE IF NOT EXISTS survey_results (
            id TEXT PRIMARY KEY,
            user_id TEXT,
            survey_type TEXT NOT NULL,
            academic_year TEXT,
            semester TEXT,
            department TEXT,
            course_name TEXT,
            course_code TEXT,
            instructor TEXT,
            axis_results TEXT,
            overall_score REAL,
            created_at TEXT DEFAULT (datetime('now')),
            synced INTEGER DEFAULT 0,
            sync_status TEXT DEFAULT 'pending'
        )`,

        // Courses Table
        `CREATE TABLE IF NOT EXISTS courses (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            code TEXT,
            instructor TEXT,
            total_students INTEGER DEFAULT 0,
            user_id TEXT,
            created_at TEXT DEFAULT (datetime('now')),
            is_active INTEGER DEFAULT 1,
            synced INTEGER DEFAULT 0,
            sync_status TEXT DEFAULT 'pending'
        )`,

        // Students Table
        `CREATE TABLE IF NOT EXISTS students (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            student_id TEXT UNIQUE,
            email TEXT,
            phone TEXT,
            course_id TEXT,
            user_id TEXT,
            created_at TEXT DEFAULT (datetime('now')),
            synced INTEGER DEFAULT 0,
            sync_status TEXT DEFAULT 'pending',
            FOREIGN KEY (course_id) REFERENCES courses(id)
        )`,

        // Attendance Table
        `CREATE TABLE IF NOT EXISTS attendance (
            id TEXT PRIMARY KEY,
            student_id TEXT,
            course_id TEXT,
            date TEXT,
            status TEXT DEFAULT 'present',
            notes TEXT,
            user_id TEXT,
            created_at TEXT DEFAULT (datetime('now')),
            synced INTEGER DEFAULT 0,
            sync_status TEXT DEFAULT 'pending',
            FOREIGN KEY (student_id) REFERENCES students(id),
            FOREIGN KEY (course_id) REFERENCES courses(id)
        )`,

        // Sync Queue Table
        `CREATE TABLE IF NOT EXISTS sync_queue (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            table_name TEXT NOT NULL,
            record_id TEXT NOT NULL,
            action TEXT NOT NULL,
            data TEXT,
            created_at TEXT DEFAULT (datetime('now')),
            attempts INTEGER DEFAULT 0,
            last_error TEXT
        )`,

        // Create indexes for faster queries
        `CREATE INDEX IF NOT EXISTS idx_survey_results_synced ON survey_results(synced)`,
        `CREATE INDEX IF NOT EXISTS idx_courses_synced ON courses(synced)`,
        `CREATE INDEX IF NOT EXISTS idx_students_synced ON students(synced)`,
        `CREATE INDEX IF NOT EXISTS idx_attendance_synced ON attendance(synced)`,
    ];

    for (const query of queries) {
        db.run(query);
    }

    await saveDatabase();
    console.log('✅ Tables created successfully');
};

// Generate UUID
export const generateId = () => {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
};

// Close database
export const closeDatabase = () => {
    if (db) {
        db.close();
        db = null;
    }
};

// Export for direct access if needed
export const getDatabase = () => db;
