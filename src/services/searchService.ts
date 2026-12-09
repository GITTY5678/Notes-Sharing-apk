import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { SearchSuggestion, SearchSuggestionCategory } from '../types/models';

export function deduplicateSuggestions(
  items: SearchSuggestion[],
  maxItems = 12
): SearchSuggestion[] {
  const seen = new Set<string>();
  const out: SearchSuggestion[] = [];
  for (const item of items) {
    const cleanLabel = item.label.trim();
    if (!cleanLabel) continue;
    const key = `${item.category}:${cleanLabel.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ ...item, label: cleanLabel });
    if (out.length >= maxItems) break;
  }
  return out;
}

export const searchService = {
  async getSuggestions(rawQuery: string, limit = 12): Promise<SearchSuggestion[]> {
    const term = rawQuery.trim();
    if (term.length < 1 || !isSupabaseConfigured) return [];

    // 1. Prefer the optimized PostgreSQL RPC (respects RLS via SECURITY INVOKER)
    try {
      const { data, error } = await (supabase.rpc as unknown as (
        fn: string,
        args: Record<string, unknown>
      ) => Promise<{
        data: Array<{ category: string; id: string; label: string; subtitle?: string }> | null;
        error: { message: string } | null;
      }>)('get_search_suggestions', { p_query: term, p_limit: limit });

      if (!error && Array.isArray(data)) {
        const mapped: SearchSuggestion[] = data
          .filter(r => ['author', 'topic', 'subject', 'note'].includes(r.category))
          .map(r => ({
            category: r.category as SearchSuggestionCategory,
            id: String(r.id),
            label: String(r.label),
            subtitle: r.subtitle ? String(r.subtitle) : undefined,
          }));
        return deduplicateSuggestions(mapped, limit);
      }
    } catch {
      // Fall back to direct parallel Supabase queries if RPC migration isn't applied yet
    }

    // 2. Fallback: parallel direct Supabase queries (strictly respecting RLS)
    const pattern = `%${term}%`;
    const [profilesRes, subjectsRes, notesTitleRes, notesTagsRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, full_name, department, university')
        .ilike('full_name', pattern)
        .limit(3),
      supabase
        .from('subjects')
        .select('id, name, code')
        .or(`name.ilike.${pattern},code.ilike.${pattern}`)
        .limit(3),
      supabase
        .from('notes')
        .select('id, title, file_type, subjects:subject_id ( name )')
        .or(`title.ilike.${pattern},description.ilike.${pattern}`)
        .order('total_downloads', { ascending: false })
        .limit(4),
      supabase
        .from('notes')
        .select('topic_tags')
        .limit(40),
    ]);

    const suggestions: SearchSuggestion[] = [];

    for (const p of profilesRes.data ?? []) {
      if (p.full_name?.trim()) {
        suggestions.push({
          category: 'author',
          id: p.id,
          label: p.full_name.trim(),
          subtitle: p.department || p.university || 'Contributor',
        });
      }
    }

    for (const s of subjectsRes.data ?? []) {
      if (s.name?.trim()) {
        suggestions.push({
          category: 'subject',
          id: s.id,
          label: s.name.trim(),
          subtitle: s.code || 'Subject',
        });
      }
    }

    const termLower = term.toLowerCase();
    let topicCount = 0;
    for (const n of notesTagsRes.data ?? []) {
      const tags = Array.isArray(n.topic_tags) ? n.topic_tags : [];
      for (const tag of tags) {
        if (tag && tag.toLowerCase().includes(termLower)) {
          suggestions.push({
            category: 'topic',
            id: tag.trim(),
            label: tag.trim(),
            subtitle: 'Topic tag',
          });
          topicCount++;
          if (topicCount >= 6) break;
        }
      }
      if (topicCount >= 6) break;
    }

    for (const n of (notesTitleRes.data ?? []) as unknown as Array<{
      id: string;
      title: string;
      file_type: string;
      subjects?: { name: string } | null;
    }>) {
      if (n.title?.trim()) {
        suggestions.push({
          category: 'note',
          id: n.id,
          label: n.title.trim(),
          subtitle: n.subjects?.name || n.file_type || 'Note',
        });
      }
    }

    return deduplicateSuggestions(suggestions, limit);
  },
};
