-- Migration: Support .txt and Word (.doc/.docx) uploads + Direct User-to-User Note Sharing
-- Non-destructive migration adding TXT format, Word/TXT storage MIME types,
-- public.note_shares table, RLS policies, and share_note_with_user RPC.

-- 1. Allow 'TXT' in notes.file_type check constraint
ALTER TABLE public.notes DROP CONSTRAINT IF EXISTS notes_file_type_check;
ALTER TABLE public.notes
  ADD CONSTRAINT notes_file_type_check
  CHECK (file_type IN ('PDF', 'Handwritten', 'Image', 'DOC', 'TXT'));

-- 2. Allow .txt and Word (.doc/.docx) MIME types in the 'notes' Storage bucket
UPDATE storage.buckets
SET allowed_mime_types = ARRAY[
  'application/pdf',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/png',
  'image/jpeg',
  'image/webp'
]
WHERE id = 'notes';

-- 3. Create public.note_shares table for direct user-to-user sharing history
CREATE TABLE IF NOT EXISTS public.note_shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_note_shares_sender ON public.note_shares(sender_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_note_shares_recipient ON public.note_shares(recipient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_note_shares_note ON public.note_shares(note_id);

-- 4. Enable RLS & grant privileges on public.note_shares
ALTER TABLE public.note_shares ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, DELETE ON public.note_shares TO authenticated;

DROP POLICY IF EXISTS "note_shares_select_participant" ON public.note_shares;
CREATE POLICY "note_shares_select_participant"
  ON public.note_shares FOR SELECT
  TO authenticated
  USING (auth.uid() = sender_id OR auth.uid() = recipient_id);

DROP POLICY IF EXISTS "note_shares_insert_sender" ON public.note_shares;
CREATE POLICY "note_shares_insert_sender"
  ON public.note_shares FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = sender_id);

DROP POLICY IF EXISTS "note_shares_delete_sender" ON public.note_shares;
CREATE POLICY "note_shares_delete_sender"
  ON public.note_shares FOR DELETE
  TO authenticated
  USING (auth.uid() = sender_id);

-- 5. Allow recipients to read notes directly shared with them
DROP POLICY IF EXISTS "notes_select_public_or_own" ON public.notes;
CREATE POLICY "notes_select_public_or_own"
  ON public.notes FOR SELECT
  TO authenticated
  USING (
    visibility IN ('public', 'class', 'study_group')
    OR auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.note_shares ns
      WHERE ns.note_id = notes.id AND ns.recipient_id = auth.uid()
    )
  );

-- 6. Secure RPC to share a note with another user and notify the recipient
CREATE OR REPLACE FUNCTION public.share_note_with_user(
  p_note_id UUID,
  p_recipient_id UUID,
  p_message TEXT DEFAULT ''
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sender_id UUID := auth.uid();
  v_sender_name TEXT;
  v_note_title TEXT;
  v_share_id UUID;
BEGIN
  IF v_sender_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_recipient_id = v_sender_id THEN
    RAISE EXCEPTION 'You cannot share a note with yourself';
  END IF;

  SELECT full_name INTO v_sender_name FROM public.profiles WHERE id = v_sender_id;
  SELECT title INTO v_note_title FROM public.notes WHERE id = p_note_id;

  IF v_note_title IS NULL THEN
    RAISE EXCEPTION 'Note not found';
  END IF;

  INSERT INTO public.note_shares (note_id, sender_id, recipient_id, message)
  VALUES (p_note_id, v_sender_id, p_recipient_id, COALESCE(TRIM(p_message), ''))
  RETURNING id INTO v_share_id;

  INSERT INTO public.notifications (user_id, title, message, notification_type, badge_text, note_id)
  VALUES (
    p_recipient_id,
    COALESCE(NULLIF(TRIM(v_sender_name), ''), 'A classmate') || ' shared "' || v_note_title || '" with you',
    CASE
      WHEN COALESCE(TRIM(p_message), '') <> '' THEN TRIM(p_message)
      ELSE 'Tap to open and review this shared note in NoteNest.'
    END,
    'collaboration',
    'SHARED NOTE',
    p_note_id
  );

  RETURN v_share_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.share_note_with_user(UUID, UUID, TEXT) TO authenticated;
