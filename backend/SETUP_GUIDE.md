# Free Backend & Auth Setup (Google Sheets + Google Sign-In)

This setup is **100% free**, needs no credit card, and lets you:
- Let **attendees & testers browse without signing in**
- Let you create/edit a conference once and share it with everyone
- Promote any tester's email to **Volunteer** (or **Exhibitor**) so their phone unlocks it
- Lock **Organiser Studio** (`#/organiser`) and **Admin Console** (`#/admin`) to approved Google emails only

---

## 1. Create the Google Sheet + Apps Script API

1. Go to Google Sheets and create a new blank spreadsheet (e.g., `Conference App Data`).
2. Click **Extensions → Apps Script**.
3. Delete the default code in `Code.gs` and paste everything from [`backend/Code.gs`](./Code.gs).
4. Click **Save** (floppy disk icon).
5. In the top dropdown next to **Run**, pick **`setupSheet`** and click **Run**.
   - Approve the permission prompt (choose your Google account → Advanced → Go to project).
   - This creates all tabs (`Config`, `platformConferences`, `sessions`, `attendees`, `roleInvites`, `posters`, `stays`, `transportRoutes`, `nearbySpots`, `venues`, `volunteerShifts`, `volunteerCheckIns`, `discordMessages`, `Meta`).
6. Open the **`Config`** tab in your Sheet and confirm:
   - `admin_emails`: your email (comma-separated if more than one)
   - `organiser_emails`: your email + anyone else you trust to manage conferences

---

## 2. Create a Free Google OAuth Client ID (for Sign-In with Google)

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create a free project.
2. Go to **APIs & Services → OAuth consent screen** → choose **External** → fill app name + your email → save.
   - Under **Test users**, add your email (and any organiser emails) while in testing mode.
3. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - Application type: **Web application**
   - **Authorized JavaScript origins**: add:
     - `http://localhost:5173` (local dev)
     - `https://jdeepan18.github.io` (your GitHub Pages origin)
     - *(Later, add your custom domain here too.)*
4. Copy the generated **Client ID** (ends with `.apps.googleusercontent.com`).
5. Back in Apps Script, open **Project Settings (gear icon) → Script Properties → Add script property**:
   - Property: `GOOGLE_CLIENT_ID`
   - Value: `<your-client-id>`

---

## 3. Deploy the Apps Script Web App

1. In Apps Script, click **Deploy → New deployment**.
2. Select type: **Web app**.
3. Set:
   - **Execute as:** Me
   - **Who has access:** Anyone *(required so the web app can call the API; `Code.gs` verifies Google tokens for all organiser/admin writes)*
4. Click **Deploy** and copy the **Web app URL** (ends with `/exec`).

---

## 4. Connect the Frontend (Local & GitHub Pages)

### Local development
Copy `.env.example` to `.env.local` and fill in:
```env
VITE_SHEETS_API_URL=https://script.google.com/macros/s/YOUR_ID/exec
VITE_GOOGLE_CLIENT_ID=YOUR_CLIENT_ID.apps.googleusercontent.com
```

### GitHub Pages (free hosting)
In your GitHub repo (`Jdeepan18/-conference-app`):
1. Open **Settings → Secrets and variables → Actions → New repository secret**.
2. Add:
   - `VITE_SHEETS_API_URL`
   - `VITE_GOOGLE_CLIENT_ID`
3. Open **Settings → Pages → Source** and choose **GitHub Actions**.
4. Push to `main`. Your site will be live at:
   - Attendee & Volunteer App: `https://jdeepan18.github.io/-conference-app/`
   - Desktop Organiser Studio: `https://jdeepan18.github.io/-conference-app/#/organiser`
   - Desktop Admin Console: `https://jdeepan18.github.io/-conference-app/#/admin`
   - Testing Launcher (demo mode): `https://jdeepan18.github.io/-conference-app/#/test`

---

## 5. Moving to a Custom Domain or Supabase Later

- **Custom domain:** Point your domain's DNS to GitHub Pages (Settings → Pages → Custom domain) and add the domain to Google Cloud's **Authorized JavaScript origins**. No code changes needed.
- **Supabase:** All backend calls live in [`src/services/conferenceApi.ts`](../src/services/conferenceApi.ts) behind the `ConferenceBackend` interface. When you're ready for Supabase, implement `createSupabaseBackend()` and return it in `getConferenceBackend()` — the UI stays untouched.
