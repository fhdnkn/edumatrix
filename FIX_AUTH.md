# Fix Supabase Authentication

## Problem
Signup is not working because Supabase requires email confirmation by default.

## Solution
Disable email confirmation in Supabase:

### Steps:
1. Go to [Supabase Dashboard](https://app.supabase.com)
2. Select your project: `pgmmesqsxocsqwoobfkb`
3. Go to **Authentication** → **Providers** → **Email**
4. **Uncheck** "Confirm email"
5. Click **Save**

### Then test again:
1. Go to http://localhost:5173/login
2. Click "إنشاء حساب جديد"
3. Fill in:
   - Name: Test User
   - Email: test123@example.com
   - Password: 123456
4. Click "إنشاء حساب"
5. Should see success message and switch to login
6. Login with same credentials
7. Should redirect to /attendance

## Alternative (if you want email confirmation):
Keep it enabled but configure email templates and SMTP settings in Supabase.

**For now, disable it for faster testing!**
