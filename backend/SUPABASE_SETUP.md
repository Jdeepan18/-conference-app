# Supabase Setup Guide (100% Free — No Credit Card Needed)

Supabase gives every organiser **zero-setup Google Sign-In**, automatic **laptop ↔ phone sync**, and **strict per-conference privacy** (Row-Level Security) — and testers can still browse the Attendee App without signing in.

> **Honest note about the free tier:** Free Supabase projects give you 500 MB database + 50,000 monthly active users. If a project gets zero activity for 7 days, Supabase pauses it — you can click **Restore** in the dashboard in ~30 seconds.

---

## Step 1: Create your free Supabase project (2 minutes)
1. Go to [supabase.com](https://supabase.com) and click **Start your project** (sign in with GitHub).
2. Click **New project**:
   - Name: `conference-app`
   - Database Password: *(pick any strong password and save it)*
   - Region: pick the closest one (e.g., **Mumbai / ap-south-1**)
3. Click **Create new project** and wait ~1 minute.

---

## Step 2: Create the tables & security rules (1 minute)
1. In the left menu of Supabase, click **SQL Editor → New query**.
2. Open [`backend/supabase_schema.sql`](./supabase_schema.sql) in this project and copy **everything**.
3. Paste it into the SQL Editor.
4. **Before clicking Run**, scroll to the very bottom and replace:
   - `'your-admin-email@gmail.com'` → **your Admin Gmail**
   - `'your-organiser-email@gmail.com'` → **your Organiser Gmail** (can be the same or different!)
5. Click **Run**. You should see `Success. No rows returned`.

---

## Step 3: Turn on Google Sign-In (2 minutes)
1. In Supabase left menu, click **Authentication → URL Configuration**:
   - **Site URL:** `https://jdeepan18.github.io/-conference-app/`
   - **Redirect URLs:** add:
     - `http://localhost:5173/`
     - `https://jdeepan18.github.io/-conference-app/`
2. In Supabase left menu, click **Authentication → Sign In / Providers → Google**:
   - Toggle **Enable Sign in with Google** ON.
   - Follow Supabase's link to paste your Google OAuth **Client ID** and **Client Secret** (from [Google Cloud Console](https://console.cloud.google.com/)).
   - *(Tip: Copy the **Callback URL** Supabase shows you and paste it into Google Cloud's **Authorized redirect URIs**.)*
3. Click **Save**.

---

## Step 4: Connect Supabase to GitHub Pages (1 minute)
1. In Supabase left menu, click **Project Settings → API** (or **Data API**).
2. Copy two values:
   - **Project URL** (looks like `https://xxxx.supabase.co`)
   - **anon public** key (safe to use in the browser — RLS protects your data!)
3. Open your GitHub repo (`https://github.com/Jdeepan18/-conference-app`):
   - Go to **Settings → Secrets and variables → Actions → New repository secret**.
   - Add:
     - `VITE_SUPABASE_URL` = *(your Project URL)*
     - `VITE_SUPABASE_ANON_KEY` = *(your anon public key)*
4. Go to **Settings → Pages → Source** and pick **GitHub Actions**.
5. Push your code to `main`.

---

## Your Live Links
- **Attendees / Testers (no login needed):**
  `https://jdeepan18.github.io/-conference-app/`
- **Organiser Studio (Google Sign-In required):**
  `https://jdeepan18.github.io/-conference-app/#/organiser`
- **Admin Console (Admin Google Sign-In only):**
  `https://jdeepan18.github.io/-conference-app/#/admin`
