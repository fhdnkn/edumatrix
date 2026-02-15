-- ====================================
-- حذف جميع الـ Policies القديمة
-- ====================================
-- شغّل هذا أولاً في Supabase SQL Editor
-- ====================================

-- حذف أي policy موجودة
DO $$ 
DECLARE
    r RECORD;
BEGIN
    FOR r IN (SELECT policyname FROM pg_policies WHERE tablename = 'profiles') LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON profiles', r.policyname);
    END LOOP;
END $$;

-- التحقق من الحذف
SELECT 
    CASE 
        WHEN COUNT(*) = 0 THEN 'تم حذف جميع الـ Policies بنجاح ✅'
        ELSE 'لا يزال هناك ' || COUNT(*) || ' policies'
    END as result
FROM pg_policies 
WHERE tablename = 'profiles';
