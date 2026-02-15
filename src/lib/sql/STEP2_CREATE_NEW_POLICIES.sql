-- ====================================
-- إنشاء Policies جديدة صحيحة
-- ====================================
-- شغّل هذا بعد STEP1
-- ====================================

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
    '✅ تم إنشاء ' || COUNT(*) || ' policies بنجاح' as result,
    array_agg(policyname) as policies
FROM pg_policies 
WHERE tablename = 'profiles';
