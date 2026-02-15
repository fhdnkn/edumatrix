-- ===============================================
-- Add Separator File Permission (separator_file_access)
-- ===============================================
-- هذا السكريبت يضيف صلاحية جديدة للتحكم في الوصول لملف الفواصل
-- يجب تشغيله في Supabase SQL Editor

-- 1. إضافة الصلاحية للأدمن (تفعيل تلقائي)
UPDATE profiles
SET permissions = permissions || '{"separator_file_access": true}'::jsonb
WHERE role = 'admin';

-- 2. إضافة الصلاحية للـ Instructor/Lecturer (تفعيل تلقائي - لأنهم كانوا يستخدمون ملف الفواصل سابقاً)
UPDATE profiles
SET permissions = permissions || '{"separator_file_access": true}'::jsonb
WHERE role IN ('instructor', 'lecturer');

-- 3. إضافة الصلاحية للـ Assistant (تفعيل - يحتاجون للوصول لملف الفواصل)
UPDATE profiles
SET permissions = permissions || '{"separator_file_access": true}'::jsonb
WHERE role = 'assistant';

-- 4. إضافة الصلاحية للطلاب (غير مفعلة - لا يحتاجون للوصول)
UPDATE profiles
SET permissions = permissions || '{"separator_file_access": false}'::jsonb
WHERE role = 'student';

-- 5. إضافة الصلاحية لأي مستخدم ليس لديه الصلاحية بعد (قيمة افتراضية false)
UPDATE profiles
SET permissions = jsonb_set(
    COALESCE(permissions, '{}'::jsonb),
    '{separator_file_access}',
    'false'::jsonb,
    true
)
WHERE permissions IS NULL OR NOT (permissions ? 'separator_file_access');

-- التحقق من النتيجة
SELECT 
    role,
    COUNT(*) as user_count,
    permissions->>'separator_file_access' as separator_file_permission
FROM profiles
GROUP BY role, permissions->>'separator_file_access'
ORDER BY role;

SELECT '✅ تمت إضافة صلاحية ملف الفواصل (separator_file_access) بنجاح!' as status;
