# Supabase Backend Setup Guide for NoteNest

This guide explains how to connect the existing **NoteNest** Android app to your Supabase project (Authentication, PostgreSQL Database, Storage, and Row Level Security) without modifying any UI code.

---

## 1. Create a Supabase Project

1. Go to [https://supabase.com/dashboard](https://supabase.com/dashboard) and sign in.
2. Click **New project**.
3. Choose your organization, set a project name (e.g. `notenest-prod`), generate a strong database password, select a region close to your users, and click **Create new project**.

## 2. Find Your Project URL

1. In the Supabase Dashboard, open **Project Settings** → **API** (or **Data API**).
2. Copy the **Project URL** (looks like `https://abcdefghijklmno.supabase.co`).

## 3. Find Your Publishable / Anon Key

1. On the same **Project Settings** → **API** page, copy the **`anon` / `public` (publishable)** key.
2. **Never** copy or use the `service_role` key inside the mobile application.

## 4. Configure Environment Variables

1. Copy `.env.example` to `.env` in the project root (`MyApp/.env`):

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-publishable-or-anon-key
```

2. `.env` is already listed in `.gitignore` so real credentials are never committed.
3. `babel.config.js` automatically inlines `EXPO_PUBLIC_*` environment variables at Metro bundle time into `src/lib/supabase.ts`.

## 5. Run Database Migrations

Run the three SQL migration files located in `supabase/migrations/` **in order**:

1. `supabase/migrations/202612050001_initial_schema.sql` — Creates `profiles`, `subjects`, `semesters`, `notes`, `bookmarks`, `downloads`, `ratings`, `notifications`, `flashcards`, `quiz_results`, `user_preferences`, `follows`, indexes, triggers (`handle_new_user`, `sync_note_rating_stats`), and counter RPCs.
2. `supabase/migrations/202612050002_rls_and_storage.sql` — Enables Row Level Security on all tables, applies ownership/visibility RLS policies, creates the `notes` and `avatars` Storage buckets, and applies strict Storage RLS policies.
3. `supabase/migrations/202612050003_seed_reference_data.sql` — Seeds default subjects and semesters (`ON CONFLICT DO NOTHING`).

You can run them via:
- **Supabase Dashboard → SQL Editor**: Paste and run each file in order; OR
- **Supabase CLI**:
  ```bash
  npx supabase link --project-ref <your-project-id>
  npx supabase db push
  ```

## 6. Storage Buckets

Migration `202612050002_rls_and_storage.sql` automatically creates both buckets:
- **`notes`** (`public: false`, 50 MB limit, PDF/PNG/JPG/WebP) — Accessed via signed URLs. Object path: `user_id/note_id/filename`.
- **`avatars`** (`public: true`, 5 MB limit, PNG/JPG/WebP) — Public profile photos. Object path: `user_id/avatar_<timestamp>.<ext>`.

Verify them under **Dashboard → Storage → Buckets**.

## 7. Storage Policies

The migration applies policies on `storage.objects` ensuring:
- Authenticated users can read notes via signed URLs.
- Users can **only** upload, update, or delete files inside their own folder prefix (`(storage.foldername(name))[1] = auth.uid()::text`).

## 8. Configure Email Authentication

1. Open **Authentication → Providers → Email** in the Supabase Dashboard.
2. Ensure **Email** provider is enabled.
3. Configure **Confirm email** according to your testing preference (if enabled, new users receive a verification email and NoteNest prompts them to verify before logging in).
4. Under **Authentication → Email Templates → Reset Password**, ensure the recovery template includes `{{ .Token }}` if you want users to enter the 6-digit recovery code directly in the **Forgot Password** screen.

## 9. Test Sign Up and Login

1. Rebuild or restart Metro after creating `.env` (`npx react-native start --reset-cache` or rebuild the release APK).
2. Open **Sign Up** in NoteNest, create an account, and confirm a row is created in `auth.users`, `public.profiles`, and `public.user_preferences`.
3. Log out from **Profile & Settings** and sign back in on the **Login** screen.
4. Restart the app to confirm the session persists via Android Keystore encryption (`src/lib/supabase.ts`).

## 10. Test Note Uploads & Offline Downloads

1. Tap the center **+** button → pick a PDF or image from Android storage → enter metadata → tap **Publish Notes**.
2. Confirm the file appears in **Storage → `notes` → `<user_id>/<note_id>/<filename>`** and metadata appears in **`public.notes`**.
3. Open the note → tap **Download PDF** → verify a record is inserted in **`public.downloads`** and the file remains readable in **Saved & Offline** even with airplane mode enabled.
4. Delete the note from **My Uploads** → confirm both the database row and the Storage object are removed.

## 11. Generate TypeScript Database Types

Whenever you evolve the PostgreSQL schema, regenerate `src/types/database.types.ts` using the Supabase CLI:

```bash
npx supabase gen types typescript --project-id <your-project-id> --schema public > src/types/database.types.ts
```
