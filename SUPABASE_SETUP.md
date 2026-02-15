# Supabase Setup Instructions

## Prerequisites
- Supabase account ([supabase.com](https://supabase.com))
- Access to your project's SQL Editor

## Setup Steps

### 1. Create Environment File
1. Copy `.env.example` to `.env`
2. Fill in your Supabase credentials:
```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

You can find these values in your Supabase project:
- Navigate to Project Settings > API
- Copy the "Project URL" and "anon/public" key

### 2. Run Database Migration
1. Go to your Supabase project dashboard
2. Navigate to the SQL Editor
3. Copy and paste the content of `supabase/migrations/001_initial_schema.sql`
4. Click "Run" to execute the migration

This will create:
- ✅ 8 database tables (profiles, courses, students, enrollments, etc.)
- ✅ Indexes for performance optimization
- ✅ Row Level Security (RLS) policies for all tables
- ✅ Automatic profile creation trigger

### 3. Enable Email Authentication
1. Go to Authentication > Providers
2. Enable "Email" provider
3. Configure email templates (optional)

### 4. Verify Setup
Run this query in SQL Editor to verify tables were created:
```sql
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public'
ORDER BY table_name;
```

You should see:
- attendance_records
- courses
- enrollments
- grade_items
- profiles
- sessions_metadata
- student_grades
- students

## Security Features

### Row Level Security (RLS)
All tables have RLS enabled with policies ensuring:
- Users only see their own data
- Collaborators can view courses they're invited to
- No cross-user data access

### Multi-Tenancy
Each user has isolated data through:
- `owner_id` column in main tables
- RLS policies checking `auth.uid()`
- Collaborators array for shared access

## Next Steps
After completing this setup:
1. ✅ Database is ready
2. ⏸️ Implement authentication UI
3. ⏸️ Migrate data layer in React components
4. ⏸️ Test with real users

## Troubleshooting

### "relation already exists" error
- Tables already created, safe to ignore
- Or drop and recreate: `DROP TABLE table_name CASCADE;`

### RLS blocking queries
- Ensure you're authenticated
- Check policies in Table Editor > Policies

### Can't find tables
- Verify schema is `public`
- Check if migration ran successfully
