-- Create a table for global system settings
-- This table is intended to store configuration like 'landing_page_config', 'maintenance_mode', etc.
-- It uses a Key-Value pair approach where 'value' is a JSONB column for flexibility.

CREATE TABLE IF NOT EXISTS public.system_settings (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL,
    description TEXT,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_by UUID REFERENCES auth.users(id)
);

-- Enable RLS
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- Policies

-- 1. Public Read Access: Everyone (including anonymous users) needs to read settings like landing page config
CREATE POLICY "Public read access"
ON public.system_settings
FOR SELECT
USING (true);

-- 2. Admin Write Access: Only admins can insert/update/delete
CREATE POLICY "Admin full access"
ON public.system_settings
FOR ALL
USING (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
    )
);

-- Trigger to update updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER on_system_settings_updated
    BEFORE UPDATE ON public.system_settings
    FOR EACH ROW
    EXECUTE PROCEDURE public.handle_updated_at();

-- Insert default landing page configuration
INSERT INTO public.system_settings (key, value, description)
VALUES (
    'landing_page_config',
    '{"home": true, "features": true, "pricing": true, "modules": true, "faq": true}',
    'Configuration for Landing Page sections visibility'
)
ON CONFLICT (key) DO NOTHING;
