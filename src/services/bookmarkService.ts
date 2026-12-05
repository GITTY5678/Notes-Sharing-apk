import { supabase } from '../lib/supabase';
import { Note } from '../types/models';
import { notesService } from './notesService';

export const bookmarkService = {
  async toggleBookmark(userId: string, noteId: string): Promise<boolean> {
    const { data: existing } = await supabase
      .from('bookmarks')
      .select('id')
      .eq('user_id', userId)
      .eq('note_id', noteId)
      .maybeSingle();

    if (existing) {
      await supabase.from('bookmarks').delete().eq('id', existing.id);
      return false;
    }

    await supabase
      .from('bookmarks')
      .upsert({ user_id: userId, note_id: noteId }, { onConflict: 'user_id,note_id' });
    return true;
  },

  async getBookmarkedNotes(userId: string): Promise<Note[]> {
    const { data, error } = await supabase
      .from('bookmarks')
      .select('note_id')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error || !data || data.length === 0) return [];

    const all = await notesService.getNotes(userId);
    const idSet = new Set(data.map(b => b.note_id));
    return all.filter(n => idSet.has(n.id));
  },
};
