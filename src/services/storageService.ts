import { supabase } from '../lib/supabase';
import { NoteNestNative } from '../native/NoteNestNative';

const NOTES_BUCKET = 'notes';
const AVATARS_BUCKET = 'avatars';

/**
 * Pure JS base64 -> Uint8Array decoder (works in Hermes/React Native without Node Buffer).
 */
function base64ToUint8Array(base64: string): Uint8Array {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const clean = base64.replace(/[^A-Za-z0-9+/=]/g, '');
  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  const byteLength = (clean.length * 3) / 4 - padding;
  const bytes = new Uint8Array(byteLength);

  let p = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const c1 = chars.indexOf(clean[i]);
    const c2 = chars.indexOf(clean[i + 1]);
    const c3 = chars.indexOf(clean[i + 2]);
    const c4 = chars.indexOf(clean[i + 3]);

    const triplet = (c1 << 18) | (c2 << 12) | ((c3 & 63) << 6) | (c4 & 63);
    if (p < byteLength) bytes[p++] = (triplet >> 16) & 0xff;
    if (p < byteLength) bytes[p++] = (triplet >> 8) & 0xff;
    if (p < byteLength) bytes[p++] = triplet & 0xff;
  }
  return bytes;
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export const storageService = {
  buildNotePath(userId: string, noteId: string, fileName: string): string {
    return `${userId}/${noteId}/${sanitizeFileName(fileName)}`;
  },

  async uploadNoteFile(params: {
    userId: string;
    noteId: string;
    localFilePath: string;
    fileName: string;
    mimeType: string;
  }): Promise<string> {
    const storagePath = this.buildNotePath(params.userId, params.noteId, params.fileName);
    const base64 = await NoteNestNative.readFileAsBase64(params.localFilePath);
    const bytes = base64ToUint8Array(base64);

    const { error } = await supabase.storage
      .from(NOTES_BUCKET)
      .upload(storagePath, bytes, {
        contentType: params.mimeType || 'application/pdf',
        upsert: true,
      });

    if (error) {
      throw new Error(`Storage upload failed: ${error.message}`);
    }
    return storagePath;
  },

  async getSignedNoteUrl(storagePath: string, expiresInSeconds = 3600): Promise<string | null> {
    if (!storagePath || storagePath.startsWith('/')) return null;
    const { data, error } = await supabase.storage
      .from(NOTES_BUCKET)
      .createSignedUrl(storagePath, expiresInSeconds);
    if (error || !data?.signedUrl) return null;
    return data.signedUrl;
  },

  async downloadNoteToLocal(
    storagePath: string,
    noteId: string,
    fileName: string
  ): Promise<{ localPath: string; fileSize: number } | null> {
    const signedUrl = await this.getSignedNoteUrl(storagePath, 600);
    if (!signedUrl) return null;
    const saved = await NoteNestNative.downloadUrlToFile(signedUrl, noteId, fileName);
    return { localPath: saved.localPath, fileSize: saved.fileSize };
  },

  async deleteNoteFile(storagePath: string): Promise<void> {
    if (!storagePath || storagePath.startsWith('/')) return;
    await supabase.storage.from(NOTES_BUCKET).remove([storagePath]);
  },

  async uploadAvatar(userId: string, localUriOrPath: string): Promise<string> {
    const cleanPath = localUriOrPath.replace(/^file:\/\//, '');
    const ext = cleanPath.split('.').pop()?.toLowerCase() || 'jpg';
    const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
    const storagePath = `${userId}/avatar_${Date.now()}.${ext}`;

    const base64 = await NoteNestNative.readFileAsBase64(cleanPath);
    const bytes = base64ToUint8Array(base64);

    const { error } = await supabase.storage
      .from(AVATARS_BUCKET)
      .upload(storagePath, bytes, {
        contentType: mime,
        upsert: true,
      });

    if (error) {
      throw new Error(`Avatar upload failed: ${error.message}`);
    }

    const { data } = supabase.storage.from(AVATARS_BUCKET).getPublicUrl(storagePath);
    return data.publicUrl;
  },
};
