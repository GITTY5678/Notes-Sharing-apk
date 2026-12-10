import { Share } from 'react-native';
import {
  buildNoteShareUrl,
  isValidNoteId,
  parseNoteIdFromUrl,
  shareService,
} from '../src/services/shareService';
import { Note } from '../src/types/models';

function makeNote(overrides: Partial<Note> = {}): Note {
  return {
    id: '550e8400-e29b-41d4-a716-446655440000',
    title: 'Data Structures Unit 2',
    description: 'Trees and Graphs',
    contentBody: 'Trees represent hierarchical data.',
    subjectId: 'sub_1',
    subjectName: 'Computer Science',
    subjectCode: 'CS204',
    semesterId: 'sem_4',
    semesterName: 'Semester 4',
    tags: ['Trees'],
    format: 'PDF',
    fileName: 'ds_unit2.pdf',
    filePath: 'user_1/note_1/ds_unit2.pdf',
    mimeType: 'application/pdf',
    fileSizeBytes: 512000,
    pageCount: 10,
    visibility: 'public',
    authorId: 'user_1',
    authorName: 'Student',
    authorUniversity: 'University',
    authorAvatarInitials: 'ST',
    authorAvatarColor: '#3A2FD0',
    authorVerified: true,
    isVerified: true,
    verifiedBy: null,
    viewsCount: 10,
    downloadsCount: 5,
    upvotesCount: 3,
    ratingAvg: 4.8,
    ratingCount: 4,
    isTrending: false,
    accentColor: '#3A2FD0',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('Share Notes via Link & Deep Link Parsing', () => {
  it('generates a unique shareable URL containing the exact note ID', () => {
    const id = '550e8400-e29b-41d4-a716-446655440000';
    const url = buildNoteShareUrl(id);
    expect(url).toContain(id);
    expect(parseNoteIdFromUrl(url)).toBe(id);
  });

  it('parses custom scheme and HTTPS share links accurately', () => {
    const id = '550e8400-e29b-41d4-a716-446655440000';
    expect(parseNoteIdFromUrl(`notenest://note/${id}`)).toBe(id);
    expect(parseNoteIdFromUrl(`notenest://notes/${id}`)).toBe(id);
    expect(parseNoteIdFromUrl(`https://example.supabase.co/functions/v1/share-note?id=${id}`)).toBe(id);
    expect(parseNoteIdFromUrl(`https://notenest.app/note/${id}`)).toBe(id);
  });

  it('rejects invalid, empty, or malformed note IDs and URLs', () => {
    expect(isValidNoteId('')).toBe(false);
    expect(isValidNoteId('a')).toBe(false);
    expect(isValidNoteId('../etc/passwd')).toBe(false);
    expect(parseNoteIdFromUrl(null)).toBeNull();
    expect(parseNoteIdFromUrl('https://notenest.app/home')).toBeNull();
    expect(parseNoteIdFromUrl('notenest://note/bad%20id%20spaces')).toBeNull();
  });

  it('blocks sharing private notes to protect RLS privacy', async () => {
    const spy = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction } as never);
    const privateNote = makeNote({ visibility: 'private' });
    const res = await shareService.shareNote(privateNote);
    expect(res.shared).toBe(false);
    expect(res.blockedReason).toMatch(/private/i);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('invokes native Share Sheet with title and unique link for shareable notes', async () => {
    const spy = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction } as never);
    const publicNote = makeNote({ visibility: 'public' });
    const res = await shareService.shareNote(publicNote);
    expect(res.shared).toBe(true);
    expect(spy).toHaveBeenCalledTimes(1);
    const callArg = spy.mock.calls[0][0];
    expect(callArg.message).toContain(publicNote.title);
    expect(callArg.message).toContain(publicNote.id);
    spy.mockRestore();
  });
});
