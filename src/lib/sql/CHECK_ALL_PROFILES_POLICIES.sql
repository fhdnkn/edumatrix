-- فحص شامل لكل صلاحيات الأمان (RLS Policies) على جدول profiles
-- شغّل هذا في Supabase SQL Editor

-- 1. التحقق من تفعيل RLS
SELECT 
    schemaname,
    tablename,
    rowsecurity as rls_enabled
FROM pg_tables 
WHERE tablename = 'profiles';

-- 2. عرض جميع الـ Policies الحالية
SELECT 
    policyname as "اسم السياسة",
    cmd as "العملية",
    qual as "شرط القراءة", 
    with_check as "شرط الكتابة"
FROM pg_policies 
WHERE tablename = 'profiles';

-- 3. التحقق من البيانات الحالية
SELECT 
    id,
    email,
    full_name,
    permissions ? 'quick_login_access' as has_permission,
    permissions->>'quick_login_access' as permission_value
FROM profiles
LIMIT 10;
