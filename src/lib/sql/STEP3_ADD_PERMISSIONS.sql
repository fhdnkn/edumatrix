-- ====================================
-- إضافة الصلاحية للمستخدمين
-- ====================================
-- شغّل هذا بعد STEP2
-- ====================================

-- إضافة quick_login_access لجميع المستخدمين
UPDATE profiles
SET permissions = jsonb_set(
    COALESCE(permissions, '{}'::jsonb),
    '{quick_login_access}',
    'false'::jsonb,
    true
)
WHERE permissions IS NULL OR NOT (permissions ? 'quick_login_access');

-- تفعيل الصلاحية للأدمن
UPDATE profiles
SET permissions = jsonb_set(
    permissions,
    '{quick_login_access}',
    'true'::jsonb
)
WHERE permissions->>'users_manage' = 'true';

-- التحقق من النتيجة
SELECT 
    email,
    permissions ? 'quick_login_access' as has_permission,
    permissions->>'quick_login_access' as permission_value,
    permissions->>'users_manage' as is_admin
FROM profiles
ORDER BY email;
