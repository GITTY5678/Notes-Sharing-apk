import { Share } from 'react-native';
import { getSupabaseConfigStatus } from '../lib/supabase';
import { Note } from '../types/models';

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
};
