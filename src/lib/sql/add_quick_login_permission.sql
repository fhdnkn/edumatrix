-- تحديث صلاحيات المستخدمين الحاليين لإضافة quick_login_access
-- 
-- هذا السكريبت يضيف الصلاحية الجديدة quick_login_access للمستخدمين الموجودين
-- يمكن تشغيله في Supabase SQL Editor

-- ملاحظة: هذا السكريبت سيضيف الصلاحية لكن بقيمة false (غير مفعلة)
-- يمكن للأدمن تفعيلها يدوياً من واجهة إدارة المستخدمين

-- تحديث جميع المستخدمين الذين ليس لديهم الصلاحية
UPDATE profiles
SET permissions = jsonb_set(
    COALESCE(permissions, '{}'::jsonb),
    '{quick_login_access}',
    'false'::jsonb,
    true
)
WHERE permissions IS NULL OR NOT (permissions ? 'quick_login_access');

-- تفعيل الصلاحية تلقائياً للأدمن
UPDATE profiles
SET permissions = jsonb_set(
    permissions,
    '{quick_login_access}',
    'true'::jsonb
)
WHERE permissions->>'users_manage' = 'true';
