-- Non-destructive migration: fix PostgreSQL table privileges (GRANT) and RLS policies
-- for public.subjects (and all NoteNest tables) so authenticated users never receive
-- "permission denied for table subjects".

-- 1. Ensure schema & table privileges for authenticated and anon roles
GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT ON public.subjects TO anon, authenticated;
GRANT INSERT ON public.subjects TO authenticated;

GRANT SELECT ON public.semesters TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notes TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.bookmarks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.downloads TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ratings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.flashcards TO authenticated;
GRANT SELECT, INSERT ON public.quiz_results TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.user_preferences TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.follows TO authenticated;

GRANT EXECUTE ON FUNCTION public.increment_note_views(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.increment_note_downloads(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.tip_author_karma(UUID, INTEGER) TO authenticated;

-- 2. Ensure RLS is enabled on public.subjects with explicit SELECT and INSERT policies
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "subjects_select_all" ON public.subjects;
CREATE POLICY "subjects_select_all"
  ON public.subjects FOR SELECT
  TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "subjects_insert_authenticated" ON public.subjects;
CREATE POLICY "subjects_insert_authenticated"
  ON public.subjects FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

-- 3. Case-insensitive unique index on trimmed subject name to prevent duplicates
CREATE UNIQUE INDEX IF NOT EXISTS idx_subjects_name_lower
  ON public.subjects (LOWER(TRIM(name)));
