-- تحقق سريع: هل المستخدمون لديهم الصلاحية؟
-- شغّل هذا في Supabase SQL Editor

-- 1. عرض جميع المستخدمين وصلاحياتهم
SELECT 
    email,
    full_name,
    permissions ? 'quick_login_access' as has_quick_login_permission,
    permissions->>'quick_login_access' as quick_login_value,
    permissions->>'users_manage' as is_admin
FROM profiles
ORDER BY email;

-- 2. إذا لم يكن عندهم الصلاحية، شغّل هذا:
-- (احذف التعليق -- من أول السطور التالية)

-- UPDATE profiles
-- SET permissions = jsonb_set(
--     COALESCE(permissions, '{}'::jsonb),
--     '{quick_login_access}',
--     'false'::jsonb,
--     true
-- )
-- WHERE permissions IS NULL OR NOT (permissions ? 'quick_login_access');

-- UPDATE profiles
-- SET permissions = jsonb_set(
--     permissions,
--     '{quick_login_access}',
--     'true'::jsonb
-- )
-- WHERE permissions->>'users_manage' = 'true';
