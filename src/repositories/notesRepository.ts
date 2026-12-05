import { bookmarkService } from '../services/bookmarkService';
import { downloadService } from '../services/downloadService';
import { notesService } from '../services/notesService';
import { ratingService } from '../services/ratingService';
import { storageService } from '../services/storageService';
import { Note, NoteFormat, NoteVisibility, SearchFilters, Semester, Subject } from '../types/models';

export const notesRepository = {
  getSubjects(): Promise<Subject[]> {
    return notesService.getSubjects();
  },
  addCustomSubject(name: string, code: string, department: string): Promise<Subject> {
    return notesService.addCustomSubject(name, code, department);
  },
  getSemesters(): Promise<Semester[]> {
    return notesService.getSemesters();
  },
  getNotes(viewerId: string): Promise<Note[]> {
    return notesService.getNotes(viewerId);
  },
  getNoteById(noteId: string, viewerId: string): Promise<Note | null> {
    return notesService.getNoteById(noteId, viewerId);
  },
  searchNotes(viewerId: string, filters: SearchFilters): Promise<Note[]> {
    return notesService.searchNotes(viewerId, filters);
  },
  getNotesByAuthor(authorId: string, viewerId: string): Promise<Note[]> {
    return notesService.getNotesByAuthor(authorId, viewerId);
  },
  createNote(input: {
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
    return notesService.createNote(input);
  },
  updateNoteMetadata(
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
    return notesService.updateNoteMetadata(noteId, updates);
  },
  deleteNote(noteId: string): Promise<void> {
    return notesService.deleteNote(noteId);
  },
  incrementViews(noteId: string): Promise<void> {
    return notesService.incrementViews(noteId);
  },
  toggleBookmark(userId: string, noteId: string): Promise<boolean> {
    return bookmarkService.toggleBookmark(userId, noteId);
  },
  getBookmarkedNotes(userId: string): Promise<Note[]> {
    return bookmarkService.getBookmarkedNotes(userId);
  },
  downloadNoteOffline(userId: string, note: Note): Promise<{ localPath: string; fileSize: number }> {
    return downloadService.downloadNoteOffline(userId, note);
  },
  removeDownload(userId: string, noteId: string): Promise<void> {
    return downloadService.removeDownload(userId, noteId);
  },
  getDownloadedNotes(userId: string): Promise<Note[]> {
    return downloadService.getDownloadedNotes(userId);
  },
  toggleUpvote(userId: string, noteId: string): Promise<boolean> {
    return ratingService.toggleUpvote(userId, noteId);
  },
  rateNote(userId: string, noteId: string, stars: number): Promise<void> {
    return ratingService.rateNote(userId, noteId, stars);
  },
  getSignedPreviewUrl(storagePath: string): Promise<string | null> {
    return storageService.getSignedNoteUrl(storagePath, 3600);
  },
};
