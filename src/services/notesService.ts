import { supabase } from '../lib/supabase';
import { NoteNestNative } from '../native/NoteNestNative';
import {
  Note,
  NoteFormat,
  NoteVisibility,
  SearchFilters,
  Semester,
  Subject,
} from '../types/models';
import { storageService } from './storageService';

const AVATAR_COLORS = ['#3A2FD0', '#7C3AED', '#059669', '#D97706', '#2563EB'];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function colorForId(id: string): string {
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum += id.charCodeAt(i);
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}

function generateUuidV4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

interface RawJoinedNote {
  id: string;
  user_id: string;
  title: string;
  description: string;
  content_body: string;
  subject_id: string | null;
  semester_id: string | null;
  file_name: string;
  file_path: string;
  file_type: NoteFormat;
  mime_type: string;
  file_size: number;
  page_count: number;
  topic_tags: string[];
  visibility: NoteVisibility;
  is_verified: boolean;
  verified_by: string | null;
  is_trending: boolean;
  accent_color: string;
  average_rating: number;
  rating_count: number;
  total_views: number;
  total_downloads: number;
  total_upvotes: number;
  created_at: string;
  updated_at: string;
  profiles?: { full_name: string; university: string; is_verified: boolean } | null;
  subjects?: { name: string; code: string } | null;
  semesters?: { name: string } | null;
}

async function hydrateNotes(rows: RawJoinedNote[], viewerId: string): Promise<Note[]> {
  if (rows.length === 0) return [];
  const noteIds = rows.map(r => r.id);

  const [bmRes, dlRes, rtRes] = await Promise.all([
    supabase.from('bookmarks').select('note_id').eq('user_id', viewerId).in('note_id', noteIds),
    supabase
      .from('downloads')
      .select('note_id, local_file_path')
      .eq('user_id', viewerId)
      .in('note_id', noteIds),
    supabase
      .from('ratings')
      .select('note_id, rating, upvoted')
      .eq('user_id', viewerId)
      .in('note_id', noteIds),
  ]);

  const bmSet = new Set((bmRes.data ?? []).map(b => b.note_id));
  const dlMap = new Map((dlRes.data ?? []).map(d => [d.note_id, d.local_file_path]));
  const rtMap = new Map((rtRes.data ?? []).map(r => [r.note_id, r]));

  return rows.map(r => {
    const authorName = r.profiles?.full_name || 'Campus Scholar';
    const rt = rtMap.get(r.id);
    const offlinePath = dlMap.get(r.id) || null;
    return {
      id: r.id,
      title: r.title,
      description: r.description,
      contentBody: r.content_body || r.description,
      subjectId: r.subject_id ?? '',
      subjectName: r.subjects?.name ?? 'General',
      subjectCode: r.subjects?.code ?? 'NOTE',
      semesterId: r.semester_id ?? '',
      semesterName: r.semesters?.name ?? 'Semester 4',
      tags: Array.isArray(r.topic_tags) ? r.topic_tags : [],
      format: r.file_type,
      fileName: r.file_name,
      filePath: r.file_path,
      mimeType: r.mime_type,
      fileSizeBytes: Number(r.file_size ?? 0),
      pageCount: Number(r.page_count ?? 1),
      visibility: r.visibility,
      authorId: r.user_id,
      authorName,
      authorUniversity: r.profiles?.university || 'Campus University',
      authorAvatarInitials: getInitials(authorName),
      authorAvatarColor: colorForId(r.user_id),
      authorVerified: Boolean(r.profiles?.is_verified ?? true),
      isVerified: Boolean(r.is_verified),
      verifiedBy: r.verified_by,
      viewsCount: Number(r.total_views ?? 0),
      downloadsCount: Number(r.total_downloads ?? 0),
      upvotesCount: Number(r.total_upvotes ?? 0),
      ratingAvg: Number(r.average_rating ?? 0),
      ratingCount: Number(r.rating_count ?? 0),
      isTrending: Boolean(r.is_trending),
      accentColor: r.accent_color || '#3A2FD0',
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      isBookmarked: bmSet.has(r.id),
      isDownloaded: Boolean(offlinePath),
      offlinePath,
      userUpvoted: Boolean(rt?.upvoted),
      userRating: rt && rt.rating > 0 ? rt.rating : null,
    };
  });
}

const NOTE_JOIN_SELECT = `
  *,
  profiles:user_id ( full_name, university, is_verified ),
  subjects:subject_id ( name, code ),
  semesters:semester_id ( name )
`;

export const notesService = {
  async getSubjects(): Promise<Subject[]> {
    const { data, error } = await supabase
      .from('subjects')
      .select('*')
      .order('is_custom', { ascending: true })
      .order('name', { ascending: true });
    if (error || !data) throw new Error(error?.message ?? 'Failed to load subjects');
    return data.map(r => ({
      id: r.id,
      name: r.name,
      code: r.code,
      department: r.department,
      icon: r.icon,
      color: r.color,
      isCustom: r.is_custom,
      topicCount: r.topic_count,
    }));
  },

  async addCustomSubject(name: string, code: string, department: string): Promise<Subject> {
    const trimmedName = name.trim();
    const trimmedCode = code.trim().toUpperCase() || 'CUSTOM';
    const trimmedDept = department.trim() || 'General';

    // Check for an existing case-insensitive match first to avoid duplicates
    const { data: existingList } = await supabase
      .from('subjects')
      .select('*')
      .ilike('name', trimmedName)
      .limit(1);

    if (existingList && existingList.length > 0) {
      const existing = existingList[0];
      return {
        id: existing.id,
        name: existing.name,
        code: existing.code,
        department: existing.department,
        icon: existing.icon,
        color: existing.color,
        isCustom: existing.is_custom,
        topicCount: existing.topic_count,
      };
    }

    const colors = ['#3A2FD0', '#7C3AED', '#059669', '#D97706', '#2563EB'];
    const color = colors[Math.floor(Math.random() * colors.length)];
    const { data, error } = await supabase
      .from('subjects')
      .insert({
        name: trimmedName,
        code: trimmedCode,
        department: trimmedDept,
        color,
        is_custom: true,
        topic_count: 1,
      })
      .select('*')
      .single();

    if (error) {
      // Handle race-condition duplicate smoothly (PostgreSQL unique violation 23505)
      if (error.code === '23505' || error.message.toLowerCase().includes('duplicate')) {
        const { data: retry } = await supabase
          .from('subjects')
          .select('*')
          .ilike('name', trimmedName)
          .limit(1);
        if (retry && retry.length > 0) {
          const existing = retry[0];
          return {
            id: existing.id,
            name: existing.name,
            code: existing.code,
            department: existing.department,
            icon: existing.icon,
            color: existing.color,
            isCustom: existing.is_custom,
            topicCount: existing.topic_count,
          };
        }
      }
      if (
        error.code === '42501' ||
        error.message.toLowerCase().includes('permission denied') ||
        error.message.toLowerCase().includes('row-level security')
      ) {
        throw new Error(
          'Supabase permissions for "subjects" are missing. Run migration 202612060001_subjects_grants_and_rls.sql in your Supabase SQL Editor and try again.'
        );
      }
      throw new Error(error.message || 'Failed to add subject');
    }

    if (!data) throw new Error('Failed to add subject');
    return {
      id: data.id,
      name: data.name,
      code: data.code,
      department: data.department,
      icon: data.icon,
      color: data.color,
      isCustom: data.is_custom,
      topicCount: data.topic_count,
    };
  },

  async getSemesters(): Promise<Semester[]> {
    const { data, error } = await supabase
      .from('semesters')
      .select('*')
      .order('semester_number', { ascending: true });
    if (error || !data) throw new Error(error?.message ?? 'Failed to load semesters');
    return data.map(r => ({
      id: r.id,
      name: r.name,
      shortName: r.short_name,
      orderIndex: r.semester_number,
    }));
  },

  async getNotes(viewerId: string): Promise<Note[]> {
    const { data, error } = await supabase
      .from('notes')
      .select(NOTE_JOIN_SELECT)
      .order('created_at', { ascending: false })
      .limit(60);
    if (error) throw new Error(error.message);
    return hydrateNotes((data ?? []) as unknown as RawJoinedNote[], viewerId);
  },

  async getNoteById(noteId: string, viewerId: string): Promise<Note | null> {
    const { data, error } = await supabase
      .from('notes')
      .select(NOTE_JOIN_SELECT)
      .eq('id', noteId)
      .maybeSingle();
    if (error || !data) return null;
    const hydrated = await hydrateNotes([data as unknown as RawJoinedNote], viewerId);
    return hydrated[0] ?? null;
  },

  async searchNotes(viewerId: string, filters: SearchFilters): Promise<Note[]> {
    let query = supabase.from('notes').select(NOTE_JOIN_SELECT);

    if (filters.subjectId) {
      query = query.eq('subject_id', filters.subjectId);
    }
    if (filters.semesterId) {
      query = query.eq('semester_id', filters.semesterId);
    }
    if (filters.authorId) {
      query = query.eq('user_id', filters.authorId);
    }
    if (filters.format) {
      query = query.eq('file_type', filters.format);
    }
    if (filters.query.trim()) {
      const q = filters.query.trim().replace(/,/g, ' ');
      // Fetch broadly if user might be searching by author name, subject name, or topic tag
      query = query.limit(80);
      if (filters.sortBy === 'rating') {
        query = query.order('average_rating', { ascending: false });
      } else if (filters.sortBy === 'downloads') {
        query = query.order('total_downloads', { ascending: false });
      } else if (filters.sortBy === 'newest') {
        query = query.order('created_at', { ascending: false });
      } else {
        query = query
          .order('is_trending', { ascending: false })
          .order('average_rating', { ascending: false });
      }
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      const hydrated = await hydrateNotes((data ?? []) as unknown as RawJoinedNote[], viewerId);
      const qLower = q.toLowerCase();
      return hydrated.filter(
        n =>
          n.title.toLowerCase().includes(qLower) ||
          n.description.toLowerCase().includes(qLower) ||
          n.subjectName.toLowerCase().includes(qLower) ||
          n.authorName.toLowerCase().includes(qLower) ||
          n.tags.some(t => t.toLowerCase().includes(qLower))
      );
    }

    if (filters.sortBy === 'rating') {
      query = query.order('average_rating', { ascending: false });
    } else if (filters.sortBy === 'downloads') {
      query = query.order('total_downloads', { ascending: false });
    } else if (filters.sortBy === 'newest') {
      query = query.order('created_at', { ascending: false });
    } else {
      query = query
        .order('is_trending', { ascending: false })
        .order('average_rating', { ascending: false });
    }

    const { data, error } = await query.limit(60);
    if (error) throw new Error(error.message);
    return hydrateNotes((data ?? []) as unknown as RawJoinedNote[], viewerId);
  },

  async getNotesByAuthor(authorId: string, viewerId: string): Promise<Note[]> {
    const { data, error } = await supabase
      .from('notes')
      .select(NOTE_JOIN_SELECT)
      .eq('user_id', authorId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return hydrateNotes((data ?? []) as unknown as RawJoinedNote[], viewerId);
  },

  async createNote(input: {
    authorId: string;
    title: string;
    description: string;
    subjectId: string;
    subjectName: string;
    subjectCode: string;
    semesterId: string;
    semesterName: string;
    tags: string[];
    format: NoteFormat;
    fileName: string;
    filePath: string;
    mimeType: string;
    fileSizeBytes: number;
    pageCount: number;
    visibility: NoteVisibility;
  }): Promise<Note> {
    const noteId = generateUuidV4();

    // 1. Upload binary file to Supabase Storage bucket `notes` at user_id/note_id/filename
    const storagePath = await storageService.uploadNoteFile({
      userId: input.authorId,
      noteId,
      localFilePath: input.filePath,
      fileName: input.fileName,
      mimeType: input.mimeType,
    });

    // 2. Extract readable text from uploaded PDF, TXT, or Word (.docx) so AI Study Copilot & preview have true content
    let extractedBody = '';
    const lowerFile = input.fileName.toLowerCase();
    if (
      input.mimeType.includes('pdf') ||
      input.mimeType.startsWith('text/') ||
      input.mimeType.includes('word') ||
      /\.(pdf|txt|docx)$/i.test(lowerFile)
    ) {
      try {
        const extracted = await NoteNestNative.extractDocumentText(input.filePath, input.mimeType);
        if (extracted.text && !extracted.isScanned) {
          extractedBody = extracted.text;
        }
      } catch {
        // Leave empty so AI Copilot transparently reports extraction status
      }
    }

    const contentBody = extractedBody || input.description.trim();

    // 2. Insert metadata into PostgreSQL notes table; rollback storage file on failure
    const { error } = await supabase.from('notes').insert({
      id: noteId,
      user_id: input.authorId,
      title: input.title.trim(),
      description: input.description.trim(),
      content_body: contentBody,
      subject_id: input.subjectId || null,
      semester_id: input.semesterId || null,
      file_name: input.fileName,
      file_path: storagePath,
      file_type: input.format,
      mime_type: input.mimeType,
      file_size: input.fileSizeBytes,
      page_count: input.pageCount,
      topic_tags: input.tags,
      visibility: input.visibility,
    });

    if (error) {
      await storageService.deleteNoteFile(storagePath).catch(() => {});
      throw new Error(`Failed to save note metadata: ${error.message}`);
    }

    // 3. Create upload confirmation notification
    await supabase.from('notifications').insert({
      user_id: input.authorId,
      title: `Published "${input.title.trim()}"`,
      message: 'Your study note is now uploaded to NoteNest Cloud.',
      notification_type: 'verification',
      badge_text: 'UPLOAD PUBLISHED',
      note_id: noteId,
    });

    const created = await this.getNoteById(noteId, input.authorId);
    if (!created) throw new Error('Note created but could not be reloaded.');
    return created;
  },

  async updateNoteMetadata(
    noteId: string,
    updates: {
      title: string;
      description: string;
      subjectId: string;
      semesterId: string;
      tags: string[];
      visibility: NoteVisibility;
    }
  ): Promise<void> {
    const { error } = await supabase
      .from('notes')
      .update({
        title: updates.title.trim(),
        description: updates.description.trim(),
        subject_id: updates.subjectId || null,
        semester_id: updates.semesterId || null,
        topic_tags: updates.tags,
        visibility: updates.visibility,
      })
      .eq('id', noteId);
    if (error) throw new Error(error.message);
  },

  async deleteNote(noteId: string): Promise<void> {
    const { data } = await supabase
      .from('notes')
      .select('file_path')
      .eq('id', noteId)
      .maybeSingle();

    const { error } = await supabase.from('notes').delete().eq('id', noteId);
    if (error) throw new Error(error.message);

    if (data?.file_path) {
      await storageService.deleteNoteFile(data.file_path).catch(() => {});
    }
  },

  async incrementViews(noteId: string): Promise<void> {
    await supabase.rpc('increment_note_views', { p_note_id: noteId });
  },

  async incrementDownloads(noteId: string): Promise<void> {
    await supabase.rpc('increment_note_downloads', { p_note_id: noteId });
  },
};
