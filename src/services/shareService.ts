import { Share } from 'react-native';
import { getSupabaseConfigStatus, isSupabaseConfigured, supabase } from '../lib/supabase';
import { Note, NoteFormat, SharedNoteRecord, SharedUserSummary } from '../types/models';

const AVATAR_COLORS = ['#3A2FD0', '#7C3AED', '#059669', '#D97706', '#2563EB'];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function colorForId(id: string): string {
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum += id.charCodeAt(i);
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}

declare const process: {
  env: {
    EXPO_PUBLIC_SHARE_BASE_URL?: string;
  };
};

const SAFE_NOTE_ID_REGEX = /^[a-zA-Z0-9_-]{4,80}$/;

export function isValidNoteId(id: string | null | undefined): id is string {
  if (!id) return false;
  return SAFE_NOTE_ID_REGEX.test(id.trim());
}

/**
 * Generates a unique, shareable URL for the given Supabase note ID.
 * Uses EXPO_PUBLIC_SHARE_BASE_URL when configured, otherwise the Supabase
 * share-note Edge Function web fallback URL, or the native notenest:// scheme.
 */
export function buildNoteShareUrl(noteId: string): string {
  const cleanId = encodeURIComponent(noteId.trim());
  const customBase = (process.env.EXPO_PUBLIC_SHARE_BASE_URL ?? '').trim().replace(/\/+$/, '');
  if (customBase && (customBase.startsWith('https://') || customBase.startsWith('http://'))) {
    return `${customBase}/note/${cleanId}`;
  }

  const { configured, url: supabaseUrl } = getSupabaseConfigStatus();
  if (configured && supabaseUrl) {
    return `${supabaseUrl}/functions/v1/share-note?id=${cleanId}`;
  }

  return `notenest://note/${cleanId}`;
}

/**
 * Extracts a note ID from a NoteNest deep link or HTTPS share URL.
 * Supports:
 * - notenest://note/<noteId>
 * - notenest://notes/<noteId>
 * - https://<host>/functions/v1/share-note?id=<noteId>
 * - https://<host>/note/<noteId>
 */
export function parseNoteIdFromUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  // 1. Custom scheme: notenest://note/<id> or notenest://notes/<id>
  const schemeMatch = trimmed.match(/^notenest:\/\/notes?\/([^/?#]+)/i);
  if (schemeMatch?.[1]) {
    const decoded = decodeURIComponent(schemeMatch[1]).trim();
    return isValidNoteId(decoded) ? decoded : null;
  }

  // 2. HTTPS/HTTP URLs
  try {
    const parsed = new URL(trimmed);
    const idParam = parsed.searchParams.get('id') || parsed.searchParams.get('noteId');
    if (idParam) {
      const decoded = idParam.trim();
      return isValidNoteId(decoded) ? decoded : null;
    }

    const pathMatch = parsed.pathname.match(/\/notes?\/([^/?#]+)/i);
    if (pathMatch?.[1]) {
      const decoded = decodeURIComponent(pathMatch[1]).trim();
      return isValidNoteId(decoded) ? decoded : null;
    }
  } catch {
    return null;
  }

  return null;
}

export const shareService = {
  buildNoteShareUrl,
  parseNoteIdFromUrl,
  isValidNoteId,

  async shareNote(note: Note): Promise<{ shared: boolean; blockedReason?: string }> {
    if (note.visibility === 'private') {
      return {
        shared: false,
        blockedReason:
          'Private notes cannot be shared via link. Change visibility to Public, Class, or Study Group in Edit Note first.',
      };
    }

    const shareUrl = buildNoteShareUrl(note.id);
    const subjectPart = note.subjectName ? ` (${note.subjectName})` : '';
    const message = `Check out "${note.title}"${subjectPart} on NoteNest:\n${shareUrl}`;

    const result = await Share.share(
      {
        title: note.title,
        message,
        url: shareUrl,
      },
      {
        dialogTitle: `Share "${note.title}"`,
      }
    );

    return { shared: result.action === Share.sharedAction };
  },

  async searchUsersByName(rawQuery: string, excludeUserId: string): Promise<SharedUserSummary[]> {
    if (!isSupabaseConfigured) return [];
    const term = rawQuery.trim();
    let q = supabase
      .from('profiles')
      .select('id, full_name, handle, department, university, avatar_url')
      .neq('id', excludeUserId)
      .order('full_name', { ascending: true })
      .limit(15);

    if (term.length > 0) {
      const pattern = `%${term}%`;
      q = q.or(`full_name.ilike.${pattern},handle.ilike.${pattern},email.ilike.${pattern}`);
    }

    const { data, error } = await q;
    if (error || !data) return [];

    return data
      .filter(r => r.full_name?.trim())
      .map(r => ({
        id: r.id,
        fullName: r.full_name.trim(),
        handle: r.handle || '',
        department: r.department || '',
        university: r.university || '',
        avatarUri: r.avatar_url,
        avatarInitials: getInitials(r.full_name),
        avatarColor: colorForId(r.id),
      }));
  },

  async shareNoteWithUser(params: {
    noteId: string;
    recipientId: string;
    message?: string;
  }): Promise<string> {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase must be configured to share notes directly with another user.');
    }

    const { data, error } = await (supabase.rpc as unknown as (
      fn: string,
      args: Record<string, unknown>
    ) => Promise<{ data: string | null; error: { message: string; code?: string } | null }>)(
      'share_note_with_user',
      {
        p_note_id: params.noteId,
        p_recipient_id: params.recipientId,
        p_message: (params.message ?? '').trim(),
      }
    );

    if (error) {
      if (
        error.message.toLowerCase().includes('function') ||
        error.message.toLowerCase().includes('note_shares')
      ) {
        throw new Error(
          'Run migration 202612100001_txt_word_and_direct_shares.sql in your Supabase SQL Editor to enable direct user sharing.'
        );
      }
      throw new Error(error.message || 'Unable to share note with this user.');
    }

    return String(data ?? '');
  },

  async getSharedNotesHistory(
    userId: string,
    direction: 'sent' | 'received'
  ): Promise<SharedNoteRecord[]> {
    if (!isSupabaseConfigured) return [];

    const column = direction === 'sent' ? 'sender_id' : 'recipient_id';
    const { data, error } = await (supabase.from as unknown as (t: string) => {
      select: (s: string) => {
        eq: (c: string, v: string) => {
          order: (c: string, opts: { ascending: boolean }) => {
            limit: (n: number) => Promise<{ data: Array<Record<string, unknown>> | null; error: { message: string } | null }>;
          };
        };
      };
    })('note_shares')
      .select(
        `
        id,
        note_id,
        sender_id,
        recipient_id,
        message,
        created_at,
        notes:note_id ( title, file_type, subjects:subject_id ( name ) ),
        sender:sender_id ( full_name, department ),
        recipient:recipient_id ( full_name, department )
      `
      )
      .eq(column, userId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error || !data) return [];

    return data.map(row => {
      const noteObj = row.notes as {
        title?: string;
        file_type?: NoteFormat;
        subjects?: { name?: string } | null;
      } | null;
      const senderObj = row.sender as { full_name?: string; department?: string } | null;
      const recipientObj = row.recipient as { full_name?: string; department?: string } | null;
      const recId = String(row.recipient_id ?? '');
      const recName = recipientObj?.full_name?.trim() || 'Student';
      const sendName = senderObj?.full_name?.trim() || 'Student';

      return {
        id: String(row.id),
        noteId: String(row.note_id),
        noteTitle: noteObj?.title || 'Shared Note',
        noteFormat: (noteObj?.file_type ?? 'PDF') as NoteFormat,
        subjectName: noteObj?.subjects?.name || 'General',
        senderId: String(row.sender_id ?? ''),
        senderName: sendName,
        recipientId: recId,
        recipientName: recName,
        recipientDepartment: recipientObj?.department || senderObj?.department || '',
        recipientInitials: getInitials(direction === 'sent' ? recName : sendName),
        recipientColor: colorForId(direction === 'sent' ? recId : String(row.sender_id ?? '')),
        message: String(row.message ?? ''),
        createdAt: String(row.created_at ?? new Date().toISOString()),
      };
    });
  },
};
