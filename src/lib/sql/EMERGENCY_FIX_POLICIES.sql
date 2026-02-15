-- ====================================
-- إصلاح فوري - إرجاع الصلاحيات للوضع الطبيعي
-- ====================================
-- شغّل هذا فوراً في Supabase SQL Editor
-- ====================================

-- حذف جميع الـ Policies
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON profiles;
DROP POLICY IF EXISTS "Admins can update all profiles" ON profiles;
DROP POLICY IF EXISTS "Enable read access for authenticated users" ON profiles;
DROP POLICY IF EXISTS "Enable update for users based on user_id" ON profiles;
DROP POLICY IF EXISTS "Enable insert for authenticated users" ON profiles;

-- إنشاء Policies بسيطة وآمنة

-- السماح لكل المستخدمين المسجلين بقراءة جميع البروفايلات
CREATE POLICY "Allow authenticated users to read all profiles"
ON profiles FOR SELECT
TO authenticated
USING (true);

-- السماح لكل مستخدم بتحديث بروفايله الخاص
CREATE POLICY "Allow users to update own profile"
ON profiles FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- السماح للأدمن بتحديث أي بروفايل
-- (نستخدم text comparison بدل boolean عشان نتأكد من الشغل)
CREATE POLICY "Allow admins to update any profile"
ON profiles FOR UPDATE
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM profiles 
        WHERE id = auth.uid() 
        AND permissions->>'users_manage' = 'true'
    )
)
WITH CHECK (true);

-- السماح بالإضافة
CREATE POLICY "Allow authenticated insert"
ON profiles FOR INSERT
TO authenticated
WITH CHECK (true);

-- تفعيل RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- التحقق من النتيجة
SELECT 
    policyname,
    cmd
FROM pg_policies 
WHERE tablename = 'profiles'
ORDER BY policyname;
