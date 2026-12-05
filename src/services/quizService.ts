import { supabase } from '../lib/supabase';
import { QuizResult } from '../types/models';

export const quizService = {
  async saveQuizResult(
    userId: string,
    noteId: string,
    noteTitle: string,
    correctAnswers: number,
    totalQuestions: number
  ): Promise<void> {
    const pct = totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : 0;
    const { error } = await supabase.from('quiz_results').insert({
      user_id: userId,
      note_id: noteId,
      note_title: noteTitle,
      total_questions: totalQuestions,
      correct_answers: correctAnswers,
      score: pct,
    });
    if (error) throw new Error(error.message);
  },

  async getQuizResults(userId: string): Promise<QuizResult[]> {
    const { data, error } = await supabase
      .from('quiz_results')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20);
    if (error || !data) return [];

    return data.map(r => ({
      id: r.id,
      userId: r.user_id,
      noteId: r.note_id,
      noteTitle: r.note_title,
      score: r.correct_answers,
      totalQuestions: r.total_questions,
      completedAt: r.created_at,
    }));
  },
};
