-- Create storage bucket for system assets
INSERT INTO storage.buckets (id, name, public)
VALUES ('system_assets', 'system_assets', true)
ON CONFLICT (id) DO NOTHING;

-- Drop existing policies if they exist to avoid conflicts (scoped to this bucket to be safe)
-- Note: Policy names must be unique per table (storage.objects), so usage of distinct names is important.

DROP POLICY IF EXISTS "Public Access System Assets" ON storage.objects;
DROP POLICY IF EXISTS "Admin Upload System Assets" ON storage.objects;
DROP POLICY IF EXISTS "Admin Update System Assets" ON storage.objects;
DROP POLICY IF EXISTS "Admin Delete System Assets" ON storage.objects;

-- Policy to allow public read access to system assets
CREATE POLICY "Public Access System Assets"
ON storage.objects FOR SELECT
USING ( bucket_id = 'system_assets' );

-- Policy to allow admins to upload system assets
CREATE POLICY "Admin Upload System Assets"
ON storage.objects FOR INSERT
WITH CHECK ( 
    bucket_id = 'system_assets' 
    AND auth.role() = 'authenticated'
    AND EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
    )
);

-- Policy to allow admins to update system assets
CREATE POLICY "Admin Update System Assets"
ON storage.objects FOR UPDATE
USING ( 
    bucket_id = 'system_assets' 
    AND auth.role() = 'authenticated'
    AND EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
    )
);

-- Policy to allow admins to delete system assets
CREATE POLICY "Admin Delete System Assets"
ON storage.objects FOR DELETE
USING ( 
    bucket_id = 'system_assets' 
    AND auth.role() = 'authenticated'
    AND EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
    )
);
