# Multi-Tenant Deployment Guide (دليل التجهيز للكليات المختلفة)

This guide explains how to configure and deploy the Evamatrix system for different colleges/tenants using separate Supabase instances.

## 1. Environment Configuration (.env)

Each college must have its own `.env` file with its specific Supabase credentials.

**File:** `.env.production` (or `.env` for local dev)

```env
# URL for the college's specific Supabase instance
VITE_SUPABASE_URL=https://xyz.supabase.co

# Anon Key for the college's specific Supabase instance
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCBO...
```

## 2. Branding & Identity Configuration

All college-specific details (Name, Faculty Name, Logo) are centralized in `src/config/appConfig.js`.
**You must edit this file for each college before building.**

**File:** `src/config/appConfig.js`

```javascript
export const appConfig = {
    university: {
        nameEn: "Egyptian Russian University",          // University Name (English)
        nameAr: "الجامعة المصرية الروسية",              // University Name (Arabic)
        facultyEn: "Faculty of Management, Economics and Business Technology", // Faculty Name (English) - Change this!
        facultyAr: "كلية الإدارة والاقتصاد وتكنولوجيا الأعمال",          // Faculty Name (Arabic) - Change this!
        logo: "/ERU_Logo_Final.png"                     // Path to logo in 'public' folder
    },
    // ...
};
```

**Steps to change Logo:**
1.  Place the new logo file (e.g., `pharmacy_logo.png`) in the `public/` folder.
2.  Update `appConfig.university.logo` to `"/pharmacy_logo.png"`.

## 3. Database Schema

Since each college has a new Supabase instance, you must deploy the database schema to the new instance.
(You should export the schema from the main instance and run it in the SQL Editor of the new instance).

## 4. Building & Deploying

Once `.env` and `appConfig.js` are updated:

1.  **Install Dependencies:**
    ```bash
    npm install
    ```

2.  **Build the Project:**
    ```bash
    npm run build
    ```

3.  **Deploy:**
    Upload the contents of the `dist/` folder to your hosting provider (e.g., Netlify, Vercel, FTP).

---
**Summary Checklist for New College:**
- [ ] Create new Supabase Project.
- [ ] Copy Schema (Tables/RLS) to new Supabase.
- [ ] Update `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` in `.env`.
- [ ] Update University/Faculty names in `src/config/appConfig.js`.
- [ ] Build (`npm run build`) and Deploy.
