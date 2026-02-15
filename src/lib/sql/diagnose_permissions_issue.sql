-- تشخيص مشكلة عدم حفظ الصلاحيات
-- شغّل هذا السكريبت في Supabase SQL Editor للتحقق من الـ Policies والبيانات

-- 1. التحقق من RLS Policies على جدول profiles
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies 
WHERE tablename = 'profiles';

-- 2. التحقق من البيانات الحالية لمستخدم معين
-- (استبدل 'user-email@example.com' بالإيميل الفعلي للمستخدم)
SELECT 
    id,
    email,
    full_name,
    permissions
FROM profiles
WHERE email = 'admin@evamatrix.com';  -- غيّر الإيميل هنا

-- 3. محاولة تحديث يدوي مباشر
-- (استبدل 'user-id-here' بالـ ID الفعلي)
-- UPDATE profiles
-- SET permissions = jsonb_set(
--     permissions,
--     '{quick_login_access}',
--     'true'::jsonb
-- )
-- WHERE id = 'user-id-here';

-- 4. التحقق من النتيجة بعد التحديث
-- SELECT permissions FROM profiles WHERE id = 'user-id-here';
