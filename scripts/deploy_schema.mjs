import PocketBase from 'pocketbase';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

const PB_URL = 'http://pocketbase-cwg4kkw0ockkg8kw0gco4w44.72.61.111.88.sslip.io';

const pb = new PocketBase(PB_URL);
pb.autoCancellation(false);

const rl = createInterface({ input, output });

// Map to store collection IDs for relations
const collectionIds = {};

async function createCollection(name, schemaParam) {
    try {
        // Resolve schema if it's a function (to inject IDs)
        const schema = typeof schemaParam === 'function' ? schemaParam(collectionIds) : schemaParam;

        console.log(`Creating collection: ${name}...`);

        // check if exists
        try {
            const existing = await pb.collections.getFirstListItem(`name="${name}"`);
            collectionIds[name] = existing.id;
            console.log(`  - Collection ${name} already exists (ID: ${existing.id})`);
            return existing;
        } catch (e) {
            // Not found, proceed to create
        }

        const data = {
            name,
            type: 'base',
            schema
        };

        const record = await pb.collections.create(data);
        collectionIds[name] = record.id;
        console.log(`  - Created successfully (ID: ${record.id})`);
        return record;
    } catch (error) {
        console.error(`  ! Error creating ${name}:`, error.originalError?.message || error.message);
        // If it failed because it exists but my check failed (e.g. race condition), try to fetch it
        try {
            const existing = await pb.collections.getFirstListItem(`name="${name}"`);
            collectionIds[name] = existing.id;
            return existing;
        } catch (e) {
            throw error;
        }
    }
}

async function main() {
    console.log('--- PocketBase Schema Deployment ---');
    console.log(`Target: ${PB_URL}`);
    console.log('Please ensure you have run "npm install pocketbase" first!\n');

    try {
        const email = await rl.question('Admin Email: ');
        const password = await rl.question('Admin Password: ');

        console.log('\nAuthenticating...');
        await pb.admins.authWithPassword(email, password);
        console.log('Authentication successful.\n');

        // 1. Fetch Users ID
        console.log('Fetching "users" collection ID...');
        try {
            const users = await pb.collections.getFirstListItem('name="users"');
            collectionIds['users'] = users.id;
            console.log(`  - Found users (ID: ${users.id})`);
        } catch (e) {
            console.error('  ! specific "users" collection not found, assuming system default "_pb_users_auth_"');
            collectionIds['users'] = '_pb_users_auth_';
        }

        // 2. Profiles
        await createCollection('profiles', (ids) => [
            { name: 'full_name', type: 'text' },
            { name: 'email', type: 'email' }, // Duplicate for search ease
            { name: 'role', type: 'select', options: { values: ['admin', 'instructor', 'student', 'assistant'] } },
            { name: 'department', type: 'text' },
            { name: 'position', type: 'text' },
            { name: 'must_change_password', type: 'bool' },
            { name: 'temp_password_set', type: 'bool' },
            { name: 'permissions', type: 'json' },
            { name: 'user', type: 'relation', options: { collectionId: ids['users'], maxSelect: 1 } }
        ]);

        // 3. Students
        await createCollection('students', [
            { name: 'name', type: 'text', required: true },
            { name: 'university_id', type: 'text', required: true },
            { name: 'device_fingerprint', type: 'text' }
        ]);
        // Add unique index for university_id if possible manually via API or UI later

        // 4. Courses
        await createCollection('courses', (ids) => [
            { name: 'name', type: 'text', required: true },
            { name: 'code', type: 'text', required: true },
            { name: 'department', type: 'text' },
            { name: 'structure', type: 'json' },
            { name: 'semester', type: 'text' },
            { name: 'year', type: 'text' },
            { name: 'logo', type: 'file', options: { maxSelect: 1, maxSize: 5242880, mimeTypes: ['image/*'] } },
            { name: 'creator_id', type: 'relation', options: { collectionId: ids['users'], maxSelect: 1 } },
            { name: 'user_id', type: 'relation', options: { collectionId: ids['users'], maxSelect: 1 } } // Alias/Legacy
        ]);

        // 5. Enrollments
        await createCollection('enrollments', (ids) => [
            { name: 'course_id', type: 'relation', options: { collectionId: ids['courses'], maxSelect: 1, cascadeDelete: true } },
            { name: 'student_id', type: 'relation', options: { collectionId: ids['students'], maxSelect: 1, cascadeDelete: true } },
            { name: 'enrolled_at', type: 'date' }
        ]);

        // 6. Attendance Records
        await createCollection('attendance_records', (ids) => [
            { name: 'course_id', type: 'relation', options: { collectionId: ids['courses'], maxSelect: 1 } },
            { name: 'student_id', type: 'relation', options: { collectionId: ids['students'], maxSelect: 1 } },
            { name: 'status', type: 'select', options: { values: ['present', 'absent', 'late', 'excused'] } },
            { name: 'date', type: 'text' }, // or date
            { name: 'session_number', type: 'number' },
            { name: 'type', type: 'text' } // lecture, lab
        ]);

        // 7. Grade Items
        await createCollection('grade_items', (ids) => [
            { name: 'course_id', type: 'relation', options: { collectionId: ids['courses'], maxSelect: 1, cascadeDelete: true } },
            { name: 'name', type: 'text', required: true },
            { name: 'max_score', type: 'number' },
            { name: 'weight', type: 'number' }
        ]);

        // 8. Student Grades
        await createCollection('student_grades', (ids) => [
            { name: 'grade_item_id', type: 'relation', options: { collectionId: ids['grade_items'], maxSelect: 1, cascadeDelete: true } },
            { name: 'student_id', type: 'relation', options: { collectionId: ids['students'], maxSelect: 1 } },
            { name: 'score', type: 'number' },
            { name: 'feedback', type: 'text' }
        ]);

        // 9. Sessions Metadata
        await createCollection('sessions_metadata', (ids) => [
            { name: 'course_id', type: 'relation', options: { collectionId: ids['courses'], maxSelect: 1, cascadeDelete: true } },
            { name: 'session_number', type: 'number' },
            { name: 'type', type: 'text' },
            { name: 'date', type: 'text' },
            { name: 'topics', type: 'text' },
            { name: 'file', type: 'file', options: { maxSize: 10485760 } }
        ]);

        // 10. Session Pins
        await createCollection('session_pins', (ids) => [
            { name: 'course_id', type: 'relation', options: { collectionId: ids['courses'], maxSelect: 1, cascadeDelete: true } },
            { name: 'pin', type: 'text' }
        ]);

        // 11. System Settings
        await createCollection('system_settings', [
            { name: 'key', type: 'text', required: true },
            { name: 'value', type: 'json' }
        ]);

        // 12. System Assets
        await createCollection('system_assets', [
            { name: 'name', type: 'text' },
            { name: 'file', type: 'file', options: { maxSize: 104857600 } } // 100MB
        ]);

        // 13. Notifications
        await createCollection('notifications', (ids) => [
            { name: 'title', type: 'text' },
            { name: 'message', type: 'text' },
            { name: 'type', type: 'text' },
            { name: 'target_users', type: 'relation', options: { collectionId: ids['users'], maxSelect: null } }
        ]);

        // 14. User Notifications Read
        await createCollection('user_notifications_read', (ids) => [
            { name: 'user_id', type: 'relation', options: { collectionId: ids['users'], maxSelect: 1 } },
            { name: 'notification_id', type: 'relation', options: { collectionId: ids['notifications'], maxSelect: 1 } }
        ]);

        // 15. Course Invitations
        await createCollection('course_invitations', (ids) => [
            { name: 'email', type: 'email', required: true },
            { name: 'course_id', type: 'relation', options: { collectionId: ids['courses'], maxSelect: 1 } },
            { name: 'role', type: 'text' },
            { name: 'status', type: 'select', options: { values: ['pending', 'accepted', 'rejected'] } }
        ]);

        // 16. Course Collaborators
        await createCollection('course_collaborators', (ids) => [
            { name: 'user_id', type: 'relation', options: { collectionId: ids['users'], maxSelect: 1 } },
            { name: 'course_id', type: 'relation', options: { collectionId: ids['courses'], maxSelect: 1 } },
            { name: 'role', type: 'text' }
        ]);

        // 17. Survey Results
        await createCollection('survey_results', (ids) => [
            { name: 'course_id', type: 'relation', options: { collectionId: ids['courses'], maxSelect: 1 } },
            { name: 'data', type: 'json' },
            { name: 'user_id', type: 'relation', options: { collectionId: ids['users'], maxSelect: 1 } } // Optional
        ]);

        // 18. Quick Logins
        await createCollection('quick_logins', (ids) => [
            { name: 'user_id', type: 'relation', options: { collectionId: ids['users'], maxSelect: 1, cascadeDelete: true } },
            { name: 'code', type: 'text' },
            { name: 'expires_at', type: 'date' }
        ]);

        console.log('\n--- SUCCESS! All collections created/verified ---');
        console.log('You can now use your application with PocketBase.');

    } catch (err) {
        console.error('\n!!! Script Failed !!!');
        console.error(err);
    } finally {
        rl.close();
    }
}

main();
