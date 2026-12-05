import { supabase } from '../lib/supabase';
import { NoteNestNative } from '../native/NoteNestNative';
import { Note } from '../types/models';
import { notesService } from './notesService';
import { storageService } from './storageService';

export const downloadService = {
  async downloadNoteOffline(
    userId: string,
    note: Note
  ): Promise<{ localPath: string; fileSize: number }> {
    let saved: { localPath: string; fileSize: number } | null = null;

    // 1. Try downloading real file from Supabase Storage signed URL
    if (note.filePath && !note.filePath.startsWith('/')) {
      saved = await storageService
        .downloadNoteToLocal(note.filePath, note.id, note.fileName)
        .catch(() => null);
    }

    // 2. Fallback to generating a real local offline PDF if file is text-only or unreachable
    if (!saved) {
      const generated = await NoteNestNative.saveOfflineFile(
        note.id,
        note.filePath && note.filePath.startsWith('/') ? note.filePath : null,
        note.title,
        `${note.subjectName} • ${note.semesterName} • By ${note.authorName}`,
        note.contentBody || note.description
      );
      saved = { localPath: generated.localPath, fileSize: generated.fileSize };
    }

    // 3. Record download in Supabase downloads table & increment counter
    await supabase.from('downloads').upsert(
      {
        user_id: userId,
        note_id: note.id,
        local_file_path: saved.localPath,
        file_size: saved.fileSize,
        downloaded_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,note_id' }
    );
    await notesService.incrementDownloads(note.id).catch(() => {});

    return saved;
  },

  async removeDownload(userId: string, noteId: string): Promise<void> {
    const { data } = await supabase
      .from('downloads')
      .select('local_file_path')
      .eq('user_id', userId)
      .eq('note_id', noteId)
      .maybeSingle();

    if (data?.local_file_path) {
      await NoteNestNative.deleteFile(data.local_file_path).catch(() => {});
    }

    await supabase.from('downloads').delete().eq('user_id', userId).eq('note_id', noteId);
  },

  async getDownloadedNotes(userId: string): Promise<Note[]> {
    const { data, error } = await supabase
      .from('downloads')
      .select('note_id')
      .eq('user_id', userId)
      .order('downloaded_at', { ascending: false });
    if (error || !data || data.length === 0) return [];

    const all = await notesService.getNotes(userId);
    const idSet = new Set(data.map(d => d.note_id));
    return all.filter(n => idSet.has(n.id));
  },
};
