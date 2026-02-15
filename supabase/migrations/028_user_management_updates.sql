-- Add must_change_password column to profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN DEFAULT FALSE;

-- Function to allow admins to update user passwords
CREATE OR REPLACE FUNCTION admin_update_user_password(
    target_user_id UUID,
    new_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Check if the executor is an admin (you might want to enhance this check)
    -- For now, we assume RLS or API protection handles who calls this, 
    -- but checking permissions is safer.
    IF NOT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() 
        AND (permissions->>'users_manage')::boolean = true
    ) THEN
        RETURN jsonb_build_object('success', false, 'message', 'Unauthorized');
    END IF;

    -- Update auth.users password
    UPDATE auth.users
    SET encrypted_password = crypt(new_password, gen_salt('bf')),
        updated_at = NOW()
    WHERE id = target_user_id;

    -- Set must_change_password to true
    UPDATE public.profiles
    SET must_change_password = TRUE
    WHERE id = target_user_id;

    RETURN jsonb_build_object('success', true, 'message', 'Password updated successfully');
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'message', SQLERRM);
END;
$$;

-- Function to allow users to change their own password and clear the flag
CREATE OR REPLACE FUNCTION user_change_password(
    new_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Update auth.users password for the calling user
    UPDATE auth.users
    SET encrypted_password = crypt(new_password, gen_salt('bf')),
        updated_at = NOW()
    WHERE id = auth.uid();

    -- Clear must_change_password flag
    UPDATE public.profiles
    SET must_change_password = FALSE
    WHERE id = auth.uid();

    RETURN jsonb_build_object('success', true, 'message', 'Password changed successfully');
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'message', SQLERRM);
END;
$$;
