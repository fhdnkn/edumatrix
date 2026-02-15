-- تصحيح صلاحيات الأمان (RLS Policies) لجدول profiles
-- هذا السكريبت سيحذف كل الـ policies القديمة ويعمل جديدة صحيحة
-- شغّل هذا في Supabase SQL Editor

-- 1. حذف جميع الـ Policies القديمة
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON profiles;
DROP POLICY IF EXISTS "Admins can update all profiles" ON profiles;
DROP POLICY IF EXISTS "Enable read access for authenticated users" ON profiles;
DROP POLICY IF EXISTS "Enable update for users based on user_id" ON profiles;

-- 2. إنشاء Policies جديدة صحيحة

-- Policy للقراءة: كل مستخدم يقدر يقرأ بروفايله 
CREATE POLICY "Users can view own profile"
ON profiles FOR SELECT
TO authenticated
USING (auth.uid() = id);

-- Policy للقراءة: الأدمن يقدروا يشوفوا كل البروفايلات
CREATE POLICY "Admins can view all profiles"
ON profiles FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM profiles 
        WHERE id = auth.uid() 
        AND permissions->>'users_manage' = 'true'
    )
);

-- Policy للتحديث: كل مستخدم يقدر يحدث بروفايله
CREATE POLICY "Users can update own profile"
ON profiles FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- Policy للتحديث: الأدمن يقدروا يحدثوا أي بروفايل
CREATE POLICY "Admins can update all profiles"
ON profiles FOR UPDATE
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM profiles 
        WHERE id = auth.uid() 
        AND permissions->>'users_manage' = 'true'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM profiles 
        WHERE id = auth.uid() 
        AND permissions->>'users_manage' = 'true'
    )
);

-- Policy للإضافة: فقط المستخدمين المصرح لهم
CREATE POLICY "Enable insert for authenticated users"
ON profiles FOR INSERT
TO authenticated
WITH CHECK (true);

-- 3. التأكد من تفعيل RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- 4. عرض الـ Policies الجديدة للتأكد
SELECT 
    policyname,
    cmd,
    qual,
    with_check
FROM pg_policies 
WHERE tablename = 'profiles';
