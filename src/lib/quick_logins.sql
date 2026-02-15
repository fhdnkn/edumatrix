-- Create the quick_logins table
create table if not exists public.quick_logins (
  id uuid default gen_random_uuid() primary key,
  code text not null,
  access_token text not null,
  refresh_token text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  expires_at timestamp with time zone not null,
  used boolean default false
);

-- Index for faster lookups
create index if not exists quick_logins_code_idx on public.quick_logins (code);

-- Enable RLS
alter table public.quick_logins enable row level security;

-- Policies

-- Allow anyone to insert (Authenticated users generating codes)
-- Actually, strict checking: Only auth users can insert.
create policy "Authenticated users can create codes"
  on public.quick_logins
  for insert
  to authenticated
  with check (true);

-- Allow anyone to read *if* they have the code?
-- Standard RLS can't easily filter by "Do you know the secret?" without the secret being in the query.
-- We will allow 'anon' to select, but we'll rely on the exact code match in the query.
-- BUT, allowing 'anon' to select *all* rows is bad.
-- We can set RLS to check `code = current_setting('app.current_code', true)`? No, too complex.
-- Simplest for this feature: Public logic?
-- If we allow `public` select, anyone can dump the table. BAD.
-- Better: Use a function (RPC) to retrieve the token to avoid exposing the table to direct SELECT.

-- Security Best Practice: Use RPC to redeem.
-- However, for simplicity given I can't easily deploy functions if the user doesn't know how,
-- I will set a policy that allows reading ONLY single rows by ID? No we need to look up by code.
-- Let's try to be safe:
-- Policy: Anyone can read a row if they know the code? 
-- `using (code = code)` <- invalid circular logic.
-- WE WILL GO WITH: Authenticated insert (Sender). Public Select?
-- No, let's suggest a Function. It's safer.

-- ... But if user can't run the function easily?
-- I will provide the function definition here too.

CREATE OR REPLACE FUNCTION public.redeem_quick_login_code(p_code text)
RETURNS TABLE (
  access_token text,
  refresh_token text
) 
SECURITY DEFINER
AS $$
DECLARE
  v_record record;
BEGIN
  -- Find valid, unused, unexpired record
  SELECT * INTO v_record
  FROM public.quick_logins
  WHERE code = p_code
    AND used = false
    AND expires_at > now();

  IF FOUND THEN
    -- Mark as used
    UPDATE public.quick_logins
    SET used = true
    WHERE id = v_record.id;
    
    RETURN QUERY SELECT v_record.access_token, v_record.refresh_token;
  ELSE
    -- Allow slight timing attacks? It's fine for 4 digits.
    -- Better: Return nothing.
    RETURN;
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Grant execute to anon
GRANT EXECUTE ON FUNCTION public.redeem_quick_login_code TO anon;
GRANT EXECUTE ON FUNCTION public.redeem_quick_login_code TO authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_quick_login_code TO service_role;

-- If the user CANNOT create functions, we fallback to RLS?
-- Fallback RLS (Less Secure, use only if RPC fails):
-- create policy "Public can read by code" on public.quick_logins for select using (true); 
-- ^ This is unsafe. I'll stick to the function recommendation.
