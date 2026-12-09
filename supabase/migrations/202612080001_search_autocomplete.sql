-- Smart Search Autocomplete Migration
-- Adds trigram/text indexes and an RLS-respecting (SECURITY INVOKER) RPC for
-- combined author, topic, subject, and note-title autocomplete suggestions.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Fast case-insensitive partial matching indexes
CREATE INDEX IF NOT EXISTS idx_profiles_full_name_trgm
  ON public.profiles USING GIN (LOWER(full_name) gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_subjects_name_trgm
  ON public.subjects USING GIN (LOWER(name) gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_notes_title_trgm
  ON public.notes USING GIN (LOWER(title) gin_trgm_ops);

-- Combined autocomplete RPC (SECURITY INVOKER respects RLS & note visibility rules)
CREATE OR REPLACE FUNCTION public.get_search_suggestions(
  p_query TEXT,
  p_limit INTEGER DEFAULT 12
)
RETURNS TABLE (
  category TEXT,
  id TEXT,
  label TEXT,
  subtitle TEXT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH q AS (
    SELECT LOWER(TRIM(COALESCE(p_query, ''))) AS term
  ),
  matched_authors AS (
    SELECT DISTINCT ON (LOWER(TRIM(p.full_name)))
      'author'::TEXT AS category,
      p.id::TEXT AS id,
      TRIM(p.full_name) AS label,
      COALESCE(NULLIF(TRIM(p.department), ''), NULLIF(TRIM(p.university), ''), 'Contributor') AS subtitle,
      1 AS prio
    FROM public.profiles p, q
    WHERE q.term <> ''
      AND TRIM(p.full_name) <> ''
      AND LOWER(p.full_name) LIKE '%' || q.term || '%'
    ORDER BY LOWER(TRIM(p.full_name)), p.karma_points DESC
    LIMIT 3
  ),
  matched_subjects AS (
    SELECT DISTINCT ON (LOWER(TRIM(s.name)))
      'subject'::TEXT AS category,
      s.id::TEXT AS id,
      TRIM(s.name) AS label,
      s.code AS subtitle,
      2 AS prio
    FROM public.subjects s, q
    WHERE q.term <> ''
      AND (
        LOWER(s.name) LIKE '%' || q.term || '%'
        OR LOWER(s.code) LIKE '%' || q.term || '%'
      )
    ORDER BY LOWER(TRIM(s.name))
    LIMIT 3
  ),
  matched_topics AS (
    SELECT DISTINCT ON (LOWER(TRIM(tag)))
      'topic'::TEXT AS category,
      TRIM(tag) AS id,
      TRIM(tag) AS label,
      'Topic tag'::TEXT AS subtitle,
      3 AS prio
    FROM public.notes n
    CROSS JOIN LATERAL UNNEST(n.topic_tags) AS tag
    CROSS JOIN q
    WHERE q.term <> ''
      AND TRIM(tag) <> ''
      AND LOWER(tag) LIKE '%' || q.term || '%'
    ORDER BY LOWER(TRIM(tag))
    LIMIT 3
  ),
  matched_notes AS (
    SELECT DISTINCT ON (LOWER(TRIM(n.title)))
      'note'::TEXT AS category,
      n.id::TEXT AS id,
      TRIM(n.title) AS label,
      COALESCE(s.name, n.file_type) AS subtitle,
      4 AS prio
    FROM public.notes n
    LEFT JOIN public.subjects s ON s.id = n.subject_id
    CROSS JOIN q
    WHERE q.term <> ''
      AND (
        LOWER(n.title) LIKE '%' || q.term || '%'
        OR LOWER(n.description) LIKE '%' || q.term || '%'
      )
    ORDER BY LOWER(TRIM(n.title)), n.total_downloads DESC
    LIMIT 4
  ),
  combined AS (
    SELECT * FROM matched_authors
    UNION ALL
    SELECT * FROM matched_subjects
    UNION ALL
    SELECT * FROM matched_topics
    UNION ALL
    SELECT * FROM matched_notes
  )
  SELECT c.category, c.id, c.label, c.subtitle
  FROM combined c
  ORDER BY c.prio ASC, c.label ASC
  LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 12), 20));
$$;

GRANT EXECUTE ON FUNCTION public.get_search_suggestions(TEXT, INTEGER) TO authenticated;
