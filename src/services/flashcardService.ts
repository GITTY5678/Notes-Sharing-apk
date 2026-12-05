import { supabase } from '../lib/supabase';
import { Flashcard, FlashcardStatus } from '../types/models';

export const flashcardService = {
  async getFlashcards(userId: string, noteId?: string): Promise<Flashcard[]> {
    let q = supabase
      .from('flashcards')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (noteId) {
      q = q.eq('note_id', noteId);
    }

    const { data, error } = await q;
    if (error || !data) return [];

    return data.map(r => ({
      id: r.id,
      noteId: r.note_id,
      userId: r.user_id,
      tag: r.tag,
      question: r.question,
      hint: r.hint,
      answer: r.answer,
      formula: r.formula,
      status: r.status,
      reviewCount: r.review_count,
      isBookmarked: r.is_bookmarked,
      createdAt: r.created_at,
    }));
  },

  async createFlashcard(input: {
    userId: string;
    noteId: string;
    tag: string;
    question: string;
    hint: string;
    answer: string;
    formula?: string;
  }): Promise<Flashcard> {
    const { data, error } = await supabase
      .from('flashcards')
      .insert({
        user_id: input.userId,
        note_id: input.noteId,
        tag: input.tag.trim() || 'KEY CONCEPT',
        question: input.question.trim(),
        hint: input.hint.trim() || 'Recall the core formula or definition from your note.',
        answer: input.answer.trim(),
        formula: input.formula?.trim() || null,
      })
      .select('*')
      .single();

    if (error || !data) throw new Error(error?.message ?? 'Failed to save flashcard');
    return {
      id: data.id,
      noteId: data.note_id,
      userId: data.user_id,
      tag: data.tag,
      question: data.question,
      hint: data.hint,
      answer: data.answer,
      formula: data.formula,
      status: data.status,
      reviewCount: data.review_count,
      isBookmarked: data.is_bookmarked,
      createdAt: data.created_at,
    };
  },

  async updateStatus(id: string, status: FlashcardStatus): Promise<void> {
    const { data } = await supabase
      .from('flashcards')
      .select('review_count')
      .eq('id', id)
      .maybeSingle();

    await supabase
      .from('flashcards')
      .update({
        status,
        review_count: Number(data?.review_count ?? 0) + 1,
      })
      .eq('id', id);
  },

  async toggleBookmark(id: string): Promise<void> {
    const { data } = await supabase
      .from('flashcards')
      .select('is_bookmarked')
      .eq('id', id)
      .maybeSingle();

    await supabase
      .from('flashcards')
      .update({ is_bookmarked: !data?.is_bookmarked })
      .eq('id', id);
  },
};
