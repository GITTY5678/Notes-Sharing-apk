-- NoteNest Row Level Security (RLS) & Storage Policies Migration

-- ============================================================================
-- ENABLE RLS ON ALL TABLES
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.semesters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.downloads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flashcards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- PROFILES POLICIES
-- Authenticated users can view contributor profiles; users can only insert/update their own.
-- ============================================================================
DROP POLICY IF EXISTS "profiles_select_authenticated" ON public.profiles;
CREATE POLICY "profiles_select_authenticated"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ============================================================================
-- SUBJECTS & SEMESTERS POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "subjects_select_all" ON public.subjects;
CREATE POLICY "subjects_select_all"
  ON public.subjects FOR SELECT
  TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "subjects_insert_authenticated" ON public.subjects;
CREATE POLICY "subjects_insert_authenticated"
  ON public.subjects FOR INSERT
  TO authenticated
  WITH CHECK (TRUE);

DROP POLICY IF EXISTS "semesters_select_all" ON public.semesters;
CREATE POLICY "semesters_select_all"
  ON public.semesters FOR SELECT
  TO authenticated
  USING (TRUE);

-- ============================================================================
-- NOTES POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "notes_select_public_or_own" ON public.notes;
CREATE POLICY "notes_select_public_or_own"
  ON public.notes FOR SELECT
  TO authenticated
  USING (
    visibility IN ('public', 'class', 'study_group')
    OR auth.uid() = user_id
  );

DROP POLICY IF EXISTS "notes_insert_own" ON public.notes;
CREATE POLICY "notes_insert_own"
  ON public.notes FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "notes_update_own" ON public.notes;
CREATE POLICY "notes_update_own"
  ON public.notes FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "notes_delete_own" ON public.notes;
CREATE POLICY "notes_delete_own"
  ON public.notes FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ============================================================================
-- BOOKMARKS POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "bookmarks_select_own" ON public.bookmarks;
CREATE POLICY "bookmarks_select_own"
  ON public.bookmarks FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "bookmarks_insert_own" ON public.bookmarks;
CREATE POLICY "bookmarks_insert_own"
  ON public.bookmarks FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "bookmarks_delete_own" ON public.bookmarks;
CREATE POLICY "bookmarks_delete_own"
  ON public.bookmarks FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ============================================================================
-- DOWNLOADS POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "downloads_select_own" ON public.downloads;
CREATE POLICY "downloads_select_own"
  ON public.downloads FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "downloads_insert_own" ON public.downloads;
CREATE POLICY "downloads_insert_own"
  ON public.downloads FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "downloads_update_own" ON public.downloads;
CREATE POLICY "downloads_update_own"
  ON public.downloads FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "downloads_delete_own" ON public.downloads;
CREATE POLICY "downloads_delete_own"
  ON public.downloads FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ============================================================================
-- RATINGS POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "ratings_select_authenticated" ON public.ratings;
CREATE POLICY "ratings_select_authenticated"
  ON public.ratings FOR SELECT
  TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "ratings_insert_own" ON public.ratings;
CREATE POLICY "ratings_insert_own"
  ON public.ratings FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "ratings_update_own" ON public.ratings;
CREATE POLICY "ratings_update_own"
  ON public.ratings FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "ratings_delete_own" ON public.ratings;
CREATE POLICY "ratings_delete_own"
  ON public.ratings FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ============================================================================
-- NOTIFICATIONS POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
CREATE POLICY "notifications_select_own"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_insert_own" ON public.notifications;
CREATE POLICY "notifications_insert_own"
  ON public.notifications FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_update_own" ON public.notifications;
CREATE POLICY "notifications_update_own"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_delete_own" ON public.notifications;
CREATE POLICY "notifications_delete_own"
  ON public.notifications FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ============================================================================
-- FLASHCARDS POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "flashcards_all_own" ON public.flashcards;
CREATE POLICY "flashcards_all_own"
  ON public.flashcards FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- QUIZ RESULTS POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "quiz_results_select_own" ON public.quiz_results;
CREATE POLICY "quiz_results_select_own"
  ON public.quiz_results FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "quiz_results_insert_own" ON public.quiz_results;
CREATE POLICY "quiz_results_insert_own"
  ON public.quiz_results FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- USER PREFERENCES POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "user_preferences_all_own" ON public.user_preferences;
CREATE POLICY "user_preferences_all_own"
  ON public.user_preferences FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- FOLLOWS POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "follows_select_authenticated" ON public.follows;
CREATE POLICY "follows_select_authenticated"
  ON public.follows FOR SELECT
  TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "follows_insert_own" ON public.follows;
CREATE POLICY "follows_insert_own"
  ON public.follows FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = follower_id);

DROP POLICY IF EXISTS "follows_delete_own" ON public.follows;
CREATE POLICY "follows_delete_own"
  ON public.follows FOR DELETE
  TO authenticated
  USING (auth.uid() = follower_id);

-- ============================================================================
-- SUPABASE STORAGE BUCKETS & POLICIES
-- Bucket "notes": private bucket accessed via signed URLs. Path: user_id/note_id/filename
-- Bucket "avatars": public read bucket for profile photos. Path: user_id/filename
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('notes', 'notes', FALSE, 52428800, ARRAY['application/pdf', 'image/png', 'image/jpeg', 'image/webp']),
  ('avatars', 'avatars', TRUE, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

-- Notes bucket: authenticated users can read files (signed URLs) and only upload/update/delete inside their own user_id/ folder
DROP POLICY IF EXISTS "notes_storage_select_authenticated" ON storage.objects;
CREATE POLICY "notes_storage_select_authenticated"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'notes');

DROP POLICY IF EXISTS "notes_storage_insert_own" ON storage.objects;
CREATE POLICY "notes_storage_insert_own"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'notes'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "notes_storage_update_own" ON storage.objects;
CREATE POLICY "notes_storage_update_own"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'notes'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "notes_storage_delete_own" ON storage.objects;
CREATE POLICY "notes_storage_delete_own"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'notes'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Avatars bucket: public read, owner-scoped write/update/delete
DROP POLICY IF EXISTS "avatars_storage_select_public" ON storage.objects;
CREATE POLICY "avatars_storage_select_public"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "avatars_storage_insert_own" ON storage.objects;
CREATE POLICY "avatars_storage_insert_own"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "avatars_storage_update_own" ON storage.objects;
CREATE POLICY "avatars_storage_update_own"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "avatars_storage_delete_own" ON storage.objects;
CREATE POLICY "avatars_storage_delete_own"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
