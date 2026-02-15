-- Add smart_pin column to courses table safely
DO $$ 
BEGIN 
    IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'courses') THEN
        ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS smart_pin text;
    ELSE
        RAISE NOTICE 'Table public.courses does not exist. Please run initial migrations first.';
    END IF;
END $$;
