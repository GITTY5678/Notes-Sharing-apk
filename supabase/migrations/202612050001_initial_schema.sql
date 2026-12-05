-- NoteNest Supabase PostgreSQL Schema Migration
-- Non-destructive initial schema with UUID primary keys, foreign keys, indexes, and triggers.
-- Passwords are managed exclusively by Supabase Auth (auth.users); never stored in profiles.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. PROFILES (linked 1:1 with auth.users)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  handle TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  bio TEXT NOT NULL DEFAULT '',
  department TEXT NOT NULL DEFAULT 'Mechanical Engineering, B.Tech',
  university TEXT NOT NULL DEFAULT 'Campus University',
  semester TEXT NOT NULL DEFAULT 'Semester 4',
  github_url TEXT NOT NULL DEFAULT '',
  linkedin_url TEXT NOT NULL DEFAULT '',
  website_url TEXT NOT NULL DEFAULT '',
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  rank_label TEXT NOT NULL DEFAULT 'Verified Student',
  karma_points INTEGER NOT NULL DEFAULT 100,
  study_streak INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 2. SUBJECTS & SEMESTERS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  code TEXT NOT NULL DEFAULT 'SUB',
  description TEXT NOT NULL DEFAULT '',
  department TEXT NOT NULL DEFAULT 'General',
  icon TEXT NOT NULL DEFAULT 'book',
  color TEXT NOT NULL DEFAULT '#3A2FD0',
  is_custom BOOLEAN NOT NULL DEFAULT FALSE,
  topic_count INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.semesters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  semester_number SMALLINT NOT NULL UNIQUE CHECK (semester_number BETWEEN 1 AND 12),
  name TEXT NOT NULL,
  short_name TEXT NOT NULL
);

-- ============================================================================
-- 3. NOTES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  content_body TEXT NOT NULL DEFAULT '',
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  semester_id UUID REFERENCES public.semesters(id) ON DELETE SET NULL,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_type TEXT NOT NULL DEFAULT 'PDF' CHECK (file_type IN ('PDF', 'Handwritten', 'Image', 'DOC')),
  mime_type TEXT NOT NULL DEFAULT 'application/pdf',
  file_size BIGINT NOT NULL DEFAULT 0,
  page_count INTEGER NOT NULL DEFAULT 1,
  topic_tags TEXT[] NOT NULL DEFAULT '{}',
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('private', 'study_group', 'class', 'public')),
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  verified_by TEXT,
  is_trending BOOLEAN NOT NULL DEFAULT FALSE,
  accent_color TEXT NOT NULL DEFAULT '#3A2FD0',
  average_rating NUMERIC(3, 2) NOT NULL DEFAULT 0,
  rating_count INTEGER NOT NULL DEFAULT 0,
  total_views INTEGER NOT NULL DEFAULT 0,
  total_downloads INTEGER NOT NULL DEFAULT 0,
  total_upvotes INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 4. BOOKMARKS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.bookmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT bookmarks_user_note_unique UNIQUE (user_id, note_id)
);

-- ============================================================================
-- 5. DOWNLOADS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.downloads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  local_file_path TEXT NOT NULL DEFAULT '',
  file_size BIGINT NOT NULL DEFAULT 0,
  downloaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT downloads_user_note_unique UNIQUE (user_id, note_id)
);

-- ============================================================================
-- 6. RATINGS (one rating/upvote row per user per note)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL DEFAULT 0 CHECK (rating BETWEEN 0 AND 5),
  upvoted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ratings_user_note_unique UNIQUE (user_id, note_id)
);

-- ============================================================================
-- 7. NOTIFICATIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  notification_type TEXT NOT NULL DEFAULT 'system' CHECK (notification_type IN ('verification', 'reputation', 'collaboration', 'system')),
  badge_text TEXT NOT NULL DEFAULT 'SYSTEM',
  note_id UUID REFERENCES public.notes(id) ON DELETE SET NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 8. FLASHCARDS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.flashcards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  tag TEXT NOT NULL DEFAULT 'KEY CONCEPT',
  question TEXT NOT NULL,
  hint TEXT NOT NULL DEFAULT '',
  answer TEXT NOT NULL,
  formula TEXT,
  status TEXT NOT NULL DEFAULT 'due' CHECK (status IN ('due', 'learning', 'mastered')),
  review_count INTEGER NOT NULL DEFAULT 0,
  is_bookmarked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 9. QUIZ RESULTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.quiz_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  note_title TEXT NOT NULL DEFAULT '',
  total_questions INTEGER NOT NULL CHECK (total_questions > 0),
  correct_answers INTEGER NOT NULL CHECK (correct_answers >= 0),
  score NUMERIC(5, 2) NOT NULL CHECK (score BETWEEN 0 AND 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 10. USER PREFERENCES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.user_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  theme TEXT NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark')),
  notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  peer_upvotes_notif BOOLEAN NOT NULL DEFAULT TRUE,
  study_reminders_notif BOOLEAN NOT NULL DEFAULT TRUE,
  offline_wifi_only BOOLEAN NOT NULL DEFAULT FALSE,
  custom_timer_presets INTEGER[] NOT NULL DEFAULT '{15,25,45,60}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 11. FOLLOWS (author profile following)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.follows (
  follower_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (follower_id, author_id)
);

-- ============================================================================
-- INDEXES FOR FREQUENT QUERIES
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_notes_user_id ON public.notes(user_id);
CREATE INDEX IF NOT EXISTS idx_notes_subject_id ON public.notes(subject_id);
CREATE INDEX IF NOT EXISTS idx_notes_semester_id ON public.notes(semester_id);
CREATE INDEX IF NOT EXISTS idx_notes_visibility ON public.notes(visibility);
CREATE INDEX IF NOT EXISTS idx_notes_created_at ON public.notes(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notes_trending_rating ON public.notes(is_trending DESC, average_rating DESC);
CREATE INDEX IF NOT EXISTS idx_notes_topic_tags ON public.notes USING GIN(topic_tags);
CREATE INDEX IF NOT EXISTS idx_bookmarks_user_id ON public.bookmarks(user_id);
CREATE INDEX IF NOT EXISTS idx_downloads_user_id ON public.downloads(user_id);
CREATE INDEX IF NOT EXISTS idx_ratings_note_id ON public.ratings(note_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON public.notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_flashcards_user_note ON public.flashcards(user_id, note_id);
CREATE INDEX IF NOT EXISTS idx_quiz_results_user_id ON public.quiz_results(user_id, created_at DESC);

-- ============================================================================
-- TRIGGERS & HELPER FUNCTIONS
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_notes_updated_at ON public.notes;
CREATE TRIGGER trg_notes_updated_at
  BEFORE UPDATE ON public.notes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_ratings_updated_at ON public.ratings;
CREATE TRIGGER trg_ratings_updated_at
  BEFORE UPDATE ON public.ratings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_user_preferences_updated_at ON public.user_preferences;
CREATE TRIGGER trg_user_preferences_updated_at
  BEFORE UPDATE ON public.user_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Automatically provision profile & user_preferences when a new auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name TEXT;
  v_handle TEXT;
BEGIN
  v_name := COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(COALESCE(NEW.email, 'student'), '@', 1));
  v_handle := '@' || lower(regexp_replace(v_name, '[^a-zA-Z0-9]', '_', 'g')) || '_' || substr(NEW.id::text, 1, 4);

  INSERT INTO public.profiles (id, full_name, handle, email, phone, department)
  VALUES (
    NEW.id,
    v_name,
    v_handle,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    COALESCE(NEW.raw_user_meta_data->>'department', 'Mechanical Engineering, B.Tech')
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.notifications (user_id, title, message, notification_type, badge_text)
  VALUES (
    NEW.id,
    'Welcome to NoteNest! +100 Starter Karma',
    'Explore verified peer notes, download PDFs for offline study, or upload your own notes.',
    'system',
    'WELCOME'
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Keep notes.average_rating, rating_count, and total_upvotes synchronized automatically
CREATE OR REPLACE FUNCTION public.sync_note_rating_stats()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_note_id UUID;
BEGIN
  v_note_id := COALESCE(NEW.note_id, OLD.note_id);
  UPDATE public.notes
  SET
    average_rating = COALESCE((SELECT ROUND(AVG(rating)::numeric, 2) FROM public.ratings WHERE note_id = v_note_id AND rating > 0), 0),
    rating_count = (SELECT COUNT(*) FROM public.ratings WHERE note_id = v_note_id AND rating > 0),
    total_upvotes = (SELECT COUNT(*) FROM public.ratings WHERE note_id = v_note_id AND upvoted = TRUE)
  WHERE id = v_note_id;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_note_rating_stats ON public.ratings;
CREATE TRIGGER trg_sync_note_rating_stats
  AFTER INSERT OR UPDATE OR DELETE ON public.ratings
  FOR EACH ROW EXECUTE FUNCTION public.sync_note_rating_stats();

-- Safe counter RPCs callable by authenticated users
CREATE OR REPLACE FUNCTION public.increment_note_views(p_note_id UUID)
RETURNS VOID
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.notes SET total_views = total_views + 1 WHERE id = p_note_id;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.increment_note_downloads(p_note_id UUID)
RETURNS VOID
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.notes SET total_downloads = total_downloads + 1 WHERE id = p_note_id;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.tip_author_karma(p_author_id UUID, p_points INTEGER DEFAULT 25)
RETURNS VOID
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles SET karma_points = karma_points + GREATEST(1, LEAST(p_points, 100)) WHERE id = p_author_id;
END;
$$ LANGUAGE plpgsql;
