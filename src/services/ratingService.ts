import { supabase } from '../lib/supabase';

export const ratingService = {
  async toggleUpvote(userId: string, noteId: string): Promise<boolean> {
    const { data: existing } = await supabase
      .from('ratings')
      .select('id, rating, upvoted')
      .eq('user_id', userId)
      .eq('note_id', noteId)
      .maybeSingle();

    const nextUpvoted = !existing?.upvoted;
    await supabase.from('ratings').upsert(
      {
        user_id: userId,
        note_id: noteId,
        rating: existing?.rating ?? 0,
        upvoted: nextUpvoted,
      },
      { onConflict: 'user_id,note_id' }
    );
    return nextUpvoted;
  },

  async rateNote(userId: string, noteId: string, stars: number): Promise<void> {
    const { data: existing } = await supabase
      .from('ratings')
      .select('upvoted')
      .eq('user_id', userId)
      .eq('note_id', noteId)
      .maybeSingle();

    const { error } = await supabase.from('ratings').upsert(
      {
        user_id: userId,
        note_id: noteId,
        rating: Math.max(1, Math.min(5, stars)),
        upvoted: existing?.upvoted ?? false,
      },
      { onConflict: 'user_id,note_id' }
    );
    if (error) throw new Error(error.message);
  },
};
