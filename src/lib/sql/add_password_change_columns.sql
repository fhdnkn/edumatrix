-- ===================================================
-- نظام تغيير كلمة المرور الإجباري
-- ===================================================
-- شغّل هذا في Supabase SQL Editor
-- ===================================================

-- 1. إضافة عمود must_change_password لجدول profiles
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN DEFAULT false;

-- 2. إضافة عمود temp_password_set لتتبع كلمات المرور المؤقتة
ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS temp_password_set BOOLEAN DEFAULT false;

-- 3. تحديث المستخدمين الحاليين (اختياري)
-- إذا كنت تريد إجبار جميع المستخدمين على تغيير كلمات المرور:
-- UPDATE profiles SET must_change_password = true WHERE email != 'admin@evamatrix.com';

-- 4. عرض النتيجة
SELECT 
    email,
    must_change_password,
    temp_password_set,
    created_at
FROM profiles
ORDER BY created_at DESC
LIMIT 10;
