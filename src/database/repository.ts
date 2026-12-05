import { isSupabaseConfigured } from '../lib/supabase';
import { NoteNestNative } from '../native/NoteNestNative';
import { authRepository } from '../repositories/authRepository';
import { notesRepository } from '../repositories/notesRepository';
import { profileRepository } from '../repositories/profileRepository';
import { flashcardService } from '../services/flashcardService';
import { notificationService } from '../services/notificationService';
import { preferenceService } from '../services/preferenceService';
import { quizService } from '../services/quizService';
import {
  ExamPlanItem,
  Flashcard,
  FlashcardStatus,
  Note,
  NoteFormat,
  NoteVisibility,
  NotificationItem,
  QuizQuestion,
  QuizResult,
  SearchFilters,
  Semester,
  Subject,
  ThemeMode,
  User,
  UserPreferences,
} from '../types/models';
import { hashLocalPassword, initializeDatabase } from './schema';

const SESSION_KEY = 'notenest_session_user_id';

function uid(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function mapUserRow(r: Record<string, unknown>): User {
  return {
    id: String(r.id),
    fullName: String(r.full_name ?? ''),
    handle: String(r.handle ?? ''),
    email: String(r.email ?? ''),
    phone: String(r.phone ?? ''),
    passwordHash: String(r.password_hash ?? ''),
    department: String(r.department ?? ''),
    university: String(r.university ?? 'Campus University'),
    semester: String(r.semester ?? 'Semester 4'),
    bio: String(r.bio ?? ''),
    avatarUri: r.avatar_uri ? String(r.avatar_uri) : null,
    avatarInitials: String(r.avatar_initials ?? 'ST'),
    avatarColor: String(r.avatar_color ?? '#3A2FD0'),
    githubUrl: String(r.github_url ?? ''),
    linkedinUrl: String(r.linkedin_url ?? ''),
    websiteUrl: String(r.website_url ?? ''),
    isVerified: Number(r.is_verified ?? 0) === 1,
    rankLabel: String(r.rank_label ?? 'Student'),
    karmaPoints: Number(r.karma_points ?? 0),
    studyStreak: Number(r.study_streak ?? 1),
    createdAt: String(r.created_at ?? ''),
  };
}

function mapNoteRow(r: Record<string, unknown>): Note {
  let tags: string[] = [];
  try {
    tags = JSON.parse(String(r.tags_json ?? '[]'));
  } catch {
    tags = [];
  }
  return {
    id: String(r.id),
    title: String(r.title ?? ''),
    description: String(r.description ?? ''),
    contentBody: String(r.content_body ?? ''),
    subjectId: String(r.subject_id ?? ''),
    subjectName: String(r.subject_name ?? ''),
    subjectCode: String(r.subject_code ?? ''),
    semesterId: String(r.semester_id ?? ''),
    semesterName: String(r.semester_name ?? ''),
    tags,
    format: (String(r.format ?? 'PDF') as NoteFormat),
    fileName: String(r.file_name ?? 'note.pdf'),
    filePath: r.file_path ? String(r.file_path) : null,
    mimeType: String(r.mime_type ?? 'application/pdf'),
    fileSizeBytes: Number(r.file_size_bytes ?? 0),
    pageCount: Number(r.page_count ?? 1),
    visibility: (String(r.visibility ?? 'public') as NoteVisibility),
    authorId: String(r.author_id ?? ''),
    authorName: String(r.author_name ?? 'Campus Scholar'),
    authorUniversity: String(r.author_university ?? 'Campus'),
    authorAvatarInitials: String(r.author_avatar_initials ?? 'CS'),
    authorAvatarColor: String(r.author_avatar_color ?? '#3A2FD0'),
    authorVerified: Number(r.author_verified ?? 1) === 1,
    isVerified: Number(r.is_verified ?? 0) === 1,
    verifiedBy: r.verified_by ? String(r.verified_by) : null,
    viewsCount: Number(r.views_count ?? 0),
    downloadsCount: Number(r.downloads_count ?? 0),
    upvotesCount: Number(r.upvotes_count ?? 0),
    ratingAvg: Number(r.rating_avg ?? 4.5),
    ratingCount: Number(r.rating_count ?? 0),
    isTrending: Number(r.is_trending ?? 0) === 1,
    accentColor: String(r.accent_color ?? '#3A2FD0'),
    createdAt: String(r.created_at ?? ''),
    updatedAt: String(r.updated_at ?? ''),
    isBookmarked: Number(r.is_bookmarked ?? 0) === 1,
    isDownloaded: Boolean(r.offline_path),
    offlinePath: r.offline_path ? String(r.offline_path) : null,
    userUpvoted: Number(r.user_upvoted ?? 0) === 1,
    userRating: r.user_rating ? Number(r.user_rating) : null,
  };
}

const NOTE_SELECT_BASE = `
  SELECT n.*,
    u.full_name AS author_name,
    u.university AS author_university,
    u.avatar_initials AS author_avatar_initials,
    u.avatar_color AS author_avatar_color,
    u.is_verified AS author_verified,
    CASE WHEN b.id IS NOT NULL THEN 1 ELSE 0 END AS is_bookmarked,
    d.local_path AS offline_path,
    COALESCE(rt.upvoted, 0) AS user_upvoted,
    rt.rating AS user_rating
  FROM notes n
  LEFT JOIN users u ON u.id = n.author_id
  LEFT JOIN bookmarks b ON b.note_id = n.id AND b.user_id = ?
  LEFT JOIN downloads d ON d.note_id = n.id AND d.user_id = ?
  LEFT JOIN ratings rt ON rt.note_id = n.id AND rt.user_id = ?
`;

export const Repository = {
  async init(): Promise<void> {
    await initializeDatabase();
  },

  // --- Preferences ---
  async getPreferences(): Promise<UserPreferences> {
    await initializeDatabase();
    const rows = await NoteNestNative.dbQuery<{ key: string; value: string }>(
      'SELECT key, value FROM user_preferences',
      []
    );
    const map: Record<string, string> = {};
    for (const r of rows) map[r.key] = r.value;
    const apiKey = (await NoteNestNative.secureGet('notenest_ai_api_key')) ?? '';
    return {
      themeMode: (map.themeMode === 'dark' ? 'dark' : 'light') as ThemeMode,
      onboardingCompleted: map.onboardingCompleted === 'true',
      pushNotifications: map.pushNotifications !== 'false',
      peerUpvotesNotif: map.peerUpvotesNotif !== 'false',
      studyRemindersNotif: map.studyRemindersNotif !== 'false',
      offlineWifiOnly: map.offlineWifiOnly === 'true',
      aiApiEndpoint: map.aiApiEndpoint ?? '',
      aiApiKey: apiKey,
      aiModel: map.aiModel || 'gpt-4o-mini',
    };
  },

  async setPreference(key: string, value: string): Promise<void> {
    await initializeDatabase();
    if (key === 'aiApiKey') {
      if (value) {
        await NoteNestNative.secureSet('notenest_ai_api_key', value);
      } else {
        await NoteNestNative.secureDelete('notenest_ai_api_key');
      }
      return;
    }
    await NoteNestNative.dbExecute(
      'INSERT OR REPLACE INTO user_preferences (key, value) VALUES (?, ?)',
      [key, value]
    );
    if (isSupabaseConfigured) {
      const sessionUser = await authRepository.getSessionUser().catch(() => null);
      if (sessionUser) {
        const patch: Record<string, unknown> = {};
        if (key === 'themeMode') patch.theme = value === 'dark' ? 'dark' : 'light';
        if (key === 'pushNotifications') patch.notifications_enabled = value === 'true';
        if (key === 'peerUpvotesNotif') patch.peer_upvotes_notif = value === 'true';
        if (key === 'studyRemindersNotif') patch.study_reminders_notif = value === 'true';
        if (key === 'offlineWifiOnly') patch.offline_wifi_only = value === 'true';
        if (key === 'customTimerPresets') {
          try {
            patch.custom_timer_presets = JSON.parse(value);
          } catch {
            // ignore
          }
        }
        if (Object.keys(patch).length > 0) {
          await preferenceService.upsertPreference(sessionUser.id, patch).catch(() => {});
        }
      }
    }
  },

  // --- Auth & Session (Supabase Auth when configured; SQLite local fallback otherwise) ---
  async getCurrentSessionUser(): Promise<User | null> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      const remoteUser = await authRepository.getSessionUser().catch(() => null);
      if (remoteUser) {
        // Sync remote preferences into local cache on session restore
        const remotePrefs = await preferenceService.getPreferences(remoteUser.id).catch(() => null);
        if (remotePrefs) {
          await NoteNestNative.dbExecuteBatch([
            { sql: 'INSERT OR REPLACE INTO user_preferences (key, value) VALUES (?, ?)', params: ['themeMode', remotePrefs.theme] },
            { sql: 'INSERT OR REPLACE INTO user_preferences (key, value) VALUES (?, ?)', params: ['pushNotifications', String(remotePrefs.notificationsEnabled)] },
            { sql: 'INSERT OR REPLACE INTO user_preferences (key, value) VALUES (?, ?)', params: ['peerUpvotesNotif', String(remotePrefs.peerUpvotesNotif)] },
            { sql: 'INSERT OR REPLACE INTO user_preferences (key, value) VALUES (?, ?)', params: ['studyRemindersNotif', String(remotePrefs.studyRemindersNotif)] },
            { sql: 'INSERT OR REPLACE INTO user_preferences (key, value) VALUES (?, ?)', params: ['offlineWifiOnly', String(remotePrefs.offlineWifiOnly)] },
            { sql: 'INSERT OR REPLACE INTO user_preferences (key, value) VALUES (?, ?)', params: ['customTimerPresets', JSON.stringify(remotePrefs.customTimerPresets)] },
          ]).catch(() => {});
        }
        return remoteUser;
      }
      return null;
    }
    const userId = await NoteNestNative.secureGet(SESSION_KEY);
    if (!userId) return null;
    const rows = await NoteNestNative.dbQuery('SELECT * FROM users WHERE id = ?', [userId]);
    return rows.length > 0 ? mapUserRow(rows[0]) : null;
  },

  async login(identifier: string, password: string): Promise<User> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      return authRepository.login(identifier, password);
    }
    const trimmed = identifier.trim().toLowerCase();
    const rows = await NoteNestNative.dbQuery(
      'SELECT * FROM users WHERE LOWER(email) = ? OR LOWER(phone) = ? OR LOWER(handle) = ?',
      [trimmed, trimmed, trimmed]
    );
    if (rows.length === 0) {
      throw new Error('No account found with that campus email or ID.');
    }
    const user = mapUserRow(rows[0]);
    const hashed = hashLocalPassword(password);
    if (user.passwordHash !== hashed) {
      throw new Error('Incorrect password. For demo account arun.kumar@iitb.ac.in use NoteNest@123.');
    }
    await NoteNestNative.secureSet(SESSION_KEY, user.id);
    return user;
  },

  async loginDemoGoogle(): Promise<User> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      throw new Error('Supabase Auth is active. Please sign in with your registered email and password.');
    }
    const rows = await NoteNestNative.dbQuery('SELECT * FROM users WHERE id = ?', ['user_arun']);
    if (rows.length === 0) throw new Error('Demo user not available');
    const user = mapUserRow(rows[0]);
    await NoteNestNative.secureSet(SESSION_KEY, user.id);
    return user;
  },

  async signUp(input: {
    fullName: string;
    email: string;
    phone?: string;
    department: string;
    password: string;
  }): Promise<User & { requiresEmailVerification?: boolean }> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      const res = await authRepository.signUp(input);
      return { ...res.user, requiresEmailVerification: res.requiresEmailVerification };
    }
    const email = input.email.trim().toLowerCase();
    const existing = await NoteNestNative.dbQuery(
      'SELECT id FROM users WHERE LOWER(email) = ?',
      [email]
    );
    if (existing.length > 0) {
      throw new Error('An account with this email already exists. Please log in.');
    }
    const id = uid('user');
    const handle = '@' + input.fullName.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 14) + Math.floor(10 + Math.random() * 89);
    const now = new Date().toISOString();
    const university = email.endsWith('.ac.in') || email.endsWith('.edu') ? 'Verified Campus' : 'University Student';
    const colors = ['#3A2FD0', '#7C3AED', '#059669', '#D97706', '#2563EB'];
    const color = colors[Math.floor(Math.random() * colors.length)];

    await NoteNestNative.dbExecute(
      `INSERT INTO users (
        id, full_name, handle, email, phone, password_hash, department, university, semester,
        bio, avatar_uri, avatar_initials, avatar_color, github_url, linkedin_url, website_url,
        is_verified, rank_label, karma_points, study_streak, created_at
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        id,
        input.fullName.trim(),
        handle,
        email,
        input.phone?.trim() ?? '',
        hashLocalPassword(input.password),
        input.department,
        university,
        'Semester 4',
        'Peer study contributor on NoteNest.',
        null,
        getInitials(input.fullName),
        color,
        '',
        '',
        '',
        1,
        'Verified Student',
        100,
        1,
        now,
      ]
    );

    // Welcome notification
    await NoteNestNative.dbExecute(
      `INSERT INTO notifications (id, user_id, category, badge_text, title, body, note_id, is_read, created_at)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [
        uid('notif'),
        id,
        'system',
        'WELCOME',
        'Welcome to NoteNest! +100 Starter Karma',
        'Explore verified peer notes, save PDFs offline, or upload your own study material.',
        null,
        0,
        now,
      ]
    );

    await NoteNestNative.secureSet(SESSION_KEY, id);
    const rows = await NoteNestNative.dbQuery('SELECT * FROM users WHERE id = ?', [id]);
    return mapUserRow(rows[0]);
  },

  async sendPasswordResetEmail(email: string): Promise<void> {
    if (isSupabaseConfigured) {
      await authRepository.sendPasswordResetEmail(email);
    }
  },

  async verifyRecoveryOtp(email: string, otp: string): Promise<void> {
    if (isSupabaseConfigured) {
      await authRepository.verifyRecoveryOtp(email, otp);
    }
  },

  async resetPassword(email: string, newPassword: string): Promise<void> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      await authRepository.updatePassword(newPassword);
      return;
    }
    const trimmed = email.trim().toLowerCase();
    const rows = await NoteNestNative.dbQuery(
      'SELECT id FROM users WHERE LOWER(email) = ?',
      [trimmed]
    );
    if (rows.length === 0) {
      throw new Error('No local account matches that email.');
    }
    await NoteNestNative.dbExecute(
      'UPDATE users SET password_hash = ? WHERE LOWER(email) = ?',
      [hashLocalPassword(newPassword), trimmed]
    );
  },

  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      await authRepository.updatePassword(newPassword);
      return;
    }
    const rows = await NoteNestNative.dbQuery('SELECT * FROM users WHERE id = ?', [userId]);
    if (rows.length === 0) throw new Error('User not found.');
    const user = mapUserRow(rows[0]);
    if (user.passwordHash !== hashLocalPassword(currentPassword)) {
      throw new Error('Current password is incorrect.');
    }
    await NoteNestNative.dbExecute('UPDATE users SET password_hash = ? WHERE id = ?', [
      hashLocalPassword(newPassword),
      userId,
    ]);
  },

  async logout(): Promise<void> {
    if (isSupabaseConfigured) {
      await authRepository.logout();
    }
    await NoteNestNative.secureDelete(SESSION_KEY);
  },

  // --- Users & Profiles ---
  async getUserById(userId: string): Promise<User | null> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      const remote = await profileRepository.getById(userId).catch(() => null);
      if (remote) return remote;
    }
    const rows = await NoteNestNative.dbQuery('SELECT * FROM users WHERE id = ?', [userId]);
    return rows.length > 0 ? mapUserRow(rows[0]) : null;
  },

  async updateUserProfile(
    userId: string,
    updates: {
      fullName: string;
      handle: string;
      email: string;
      phone: string;
      department: string;
      semester: string;
      bio: string;
      avatarUri: string | null;
      githubUrl: string;
      linkedinUrl: string;
      websiteUrl: string;
    }
  ): Promise<User> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      return profileRepository.update(userId, updates);
    }
    await NoteNestNative.dbExecute(
      `UPDATE users SET
        full_name = ?, handle = ?, email = ?, phone = ?, department = ?, semester = ?,
        bio = ?, avatar_uri = ?, avatar_initials = ?, github_url = ?, linkedin_url = ?, website_url = ?
       WHERE id = ?`,
      [
        updates.fullName.trim(),
        updates.handle.trim(),
        updates.email.trim().toLowerCase(),
        updates.phone.trim(),
        updates.department.trim(),
        updates.semester.trim(),
        updates.bio.trim(),
        updates.avatarUri,
        getInitials(updates.fullName),
        updates.githubUrl.trim(),
        updates.linkedinUrl.trim(),
        updates.websiteUrl.trim(),
        userId,
      ]
    );
    const updated = await this.getUserById(userId);
    if (!updated) throw new Error('Failed to reload updated profile.');
    return updated;
  },

  async getUserStats(userId: string): Promise<{
    notesShared: number;
    totalUpvotes: number;
    totalViews: number;
    totalDownloads: number;
    avgRating: number;
  }> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      try {
        return await profileRepository.getStats(userId);
      } catch {
        // fallback to local cache when offline
      }
    }
    const rows = await NoteNestNative.dbQuery<{
      cnt: number;
      upvotes: number;
      views: number;
      downloads: number;
      avg_r: number;
    }>(
      `SELECT COUNT(*) AS cnt,
              COALESCE(SUM(upvotes_count), 0) AS upvotes,
              COALESCE(SUM(views_count), 0) AS views,
              COALESCE(SUM(downloads_count), 0) AS downloads,
              COALESCE(AVG(rating_avg), 0) AS avg_r
       FROM notes WHERE author_id = ?`,
      [userId]
    );
    const r = rows[0];
    return {
      notesShared: Number(r?.cnt ?? 0),
      totalUpvotes: Number(r?.upvotes ?? 0),
      totalViews: Number(r?.views ?? 0),
      totalDownloads: Number(r?.downloads ?? 0),
      avgRating: Number((Number(r?.avg_r ?? 0)).toFixed(1)),
    };
  },

  // --- Subjects & Semesters ---
  async getSubjects(): Promise<Subject[]> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      try {
        return await notesRepository.getSubjects();
      } catch {
        // fallback to SQLite cache when offline
      }
    }
    const rows = await NoteNestNative.dbQuery('SELECT * FROM subjects ORDER BY is_custom ASC, name ASC', []);
    return rows.map(r => ({
      id: String(r.id),
      name: String(r.name),
      code: String(r.code),
      department: String(r.department),
      icon: String(r.icon ?? 'book'),
      color: String(r.color ?? '#3A2FD0'),
      isCustom: Number(r.is_custom ?? 0) === 1,
      topicCount: Number(r.topic_count ?? 0),
    }));
  },

  async addCustomSubject(name: string, code: string, department: string): Promise<Subject> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      return notesRepository.addCustomSubject(name, code, department);
    }
    const id = uid('sub');
    const colors = ['#3A2FD0', '#7C3AED', '#059669', '#D97706', '#2563EB'];
    const color = colors[Math.floor(Math.random() * colors.length)];
    await NoteNestNative.dbExecute(
      'INSERT INTO subjects (id, name, code, department, icon, color, is_custom, topic_count) VALUES (?,?,?,?,?,?,?,?)',
      [id, name.trim(), code.trim().toUpperCase() || 'CUSTOM', department.trim() || 'General', 'book', color, 1, 1]
    );
    return {
      id,
      name: name.trim(),
      code: code.trim().toUpperCase() || 'CUSTOM',
      department: department.trim() || 'General',
      icon: 'book',
      color,
      isCustom: true,
      topicCount: 1,
    };
  },

  async getSemesters(): Promise<Semester[]> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      try {
        return await notesRepository.getSemesters();
      } catch {
        // fallback to SQLite cache when offline
      }
    }
    const rows = await NoteNestNative.dbQuery('SELECT * FROM semesters ORDER BY order_index ASC', []);
    return rows.map(r => ({
      id: String(r.id),
      name: String(r.name),
      shortName: String(r.short_name),
      orderIndex: Number(r.order_index),
    }));
  },

  // --- Notes Queries & Mutations ---
  async getNotes(userId: string): Promise<Note[]> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      try {
        return await notesRepository.getNotes(userId);
      } catch {
        // graceful offline fallback to local SQLite
      }
    }
    const rows = await NoteNestNative.dbQuery(
      `${NOTE_SELECT_BASE} ORDER BY n.created_at DESC`,
      [userId, userId, userId]
    );
    return rows.map(mapNoteRow);
  },

  async getNoteById(noteId: string, userId: string): Promise<Note | null> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      try {
        const remote = await notesRepository.getNoteById(noteId, userId);
        if (remote) return remote;
      } catch {
        // graceful offline fallback
      }
    }
    const rows = await NoteNestNative.dbQuery(
      `${NOTE_SELECT_BASE} WHERE n.id = ?`,
      [userId, userId, userId, noteId]
    );
    return rows.length > 0 ? mapNoteRow(rows[0]) : null;
  },

  async incrementNoteViews(noteId: string): Promise<void> {
    if (isSupabaseConfigured) {
      await notesRepository.incrementViews(noteId).catch(() => {});
      return;
    }
    await NoteNestNative.dbExecute('UPDATE notes SET views_count = views_count + 1 WHERE id = ?', [noteId]);
  },

  async searchNotes(userId: string, filters: SearchFilters): Promise<Note[]> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      try {
        return await notesRepository.searchNotes(userId, filters);
      } catch {
        // graceful offline fallback
      }
    }
    const where: string[] = [];
    const params: unknown[] = [userId, userId, userId];

    if (filters.query.trim()) {
      const q = `%${filters.query.trim().toLowerCase()}%`;
      where.push(
        '(LOWER(n.title) LIKE ? OR LOWER(n.description) LIKE ? OR LOWER(n.subject_name) LIKE ? OR LOWER(n.tags_json) LIKE ? OR LOWER(u.full_name) LIKE ?)'
      );
      params.push(q, q, q, q, q);
    }
    if (filters.subjectId) {
      where.push('n.subject_id = ?');
      params.push(filters.subjectId);
    }
    if (filters.semesterId) {
      where.push('n.semester_id = ?');
      params.push(filters.semesterId);
    }
    if (filters.format) {
      where.push('n.format = ?');
      params.push(filters.format);
    }

    let orderBy = 'n.is_trending DESC, n.rating_avg DESC, n.downloads_count DESC';
    if (filters.sortBy === 'rating') orderBy = 'n.rating_avg DESC, n.rating_count DESC';
    if (filters.sortBy === 'downloads') orderBy = 'n.downloads_count DESC';
    if (filters.sortBy === 'newest') orderBy = 'n.created_at DESC';

    const sql = `${NOTE_SELECT_BASE} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY ${orderBy}`;
    const rows = await NoteNestNative.dbQuery(sql, params);
    return rows.map(mapNoteRow);
  },

  async getNotesByAuthor(authorId: string, viewerUserId: string): Promise<Note[]> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      try {
        return await notesRepository.getNotesByAuthor(authorId, viewerUserId);
      } catch {
        // graceful offline fallback
      }
    }
    const rows = await NoteNestNative.dbQuery(
      `${NOTE_SELECT_BASE} WHERE n.author_id = ? ORDER BY n.created_at DESC`,
      [viewerUserId, viewerUserId, viewerUserId, authorId]
    );
    return rows.map(mapNoteRow);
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
    await initializeDatabase();
    if (isSupabaseConfigured) {
      return notesRepository.createNote(input);
    }
    const id = uid('note');
    const now = new Date().toISOString();
    const contentBody = `## ${input.title}\n${input.description}\n\n## Key Metadata\nSubject: ${input.subjectName} (${input.subjectCode})\nTerm: ${input.semesterName}\nTopics: ${input.tags.join(', ') || 'General Revision'}\nAttached File: ${input.fileName}`;

    await NoteNestNative.dbExecute(
      `INSERT INTO notes (
        id, title, description, content_body, subject_id, subject_name, subject_code,
        semester_id, semester_name, tags_json, format, file_name, file_path, mime_type,
        file_size_bytes, page_count, visibility, author_id, is_verified, verified_by,
        views_count, downloads_count, upvotes_count, rating_avg, rating_count,
        is_trending, accent_color, created_at, updated_at
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        id,
        input.title.trim(),
        input.description.trim(),
        contentBody,
        input.subjectId,
        input.subjectName,
        input.subjectCode,
        input.semesterId,
        input.semesterName,
        JSON.stringify(input.tags),
        input.format,
        input.fileName,
        input.filePath,
        input.mimeType,
        input.fileSizeBytes,
        input.pageCount,
        input.visibility,
        input.authorId,
        1,
        'Uploaded by You',
        1,
        0,
        1,
        5.0,
        1,
        0,
        '#3A2FD0',
        now,
        now,
      ]
    );

    // Reward +50 Nest Karma
    await NoteNestNative.dbExecute(
      'UPDATE users SET karma_points = karma_points + 50 WHERE id = ?',
      [input.authorId]
    );

    await NoteNestNative.dbExecute(
      `INSERT INTO notifications (id, user_id, category, badge_text, title, body, note_id, is_read, created_at)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [
        uid('notif'),
        input.authorId,
        'verification',
        'UPLOAD PUBLISHED',
        `Published "${input.title.trim()}"`,
        '+50 Nest Karma earned! Your note is now available in your repository.',
        id,
        0,
        now,
      ]
    );

    const created = await this.getNoteById(id, input.authorId);
    if (!created) throw new Error('Failed to retrieve newly created note');
    return created;
  },

  async updateNoteMetadata(
    noteId: string,
    updates: {
      title: string;
      description: string;
      subjectId: string;
      subjectName: string;
      subjectCode: string;
      semesterId: string;
      semesterName: string;
      tags: string[];
      visibility: NoteVisibility;
    }
  ): Promise<void> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      await notesRepository.updateNoteMetadata(noteId, updates);
      return;
    }
    await NoteNestNative.dbExecute(
      `UPDATE notes SET
        title = ?, description = ?, subject_id = ?, subject_name = ?, subject_code = ?,
        semester_id = ?, semester_name = ?, tags_json = ?, visibility = ?, updated_at = ?
       WHERE id = ?`,
      [
        updates.title.trim(),
        updates.description.trim(),
        updates.subjectId,
        updates.subjectName,
        updates.subjectCode,
        updates.semesterId,
        updates.semesterName,
        JSON.stringify(updates.tags),
        updates.visibility,
        new Date().toISOString(),
        noteId,
      ]
    );
  },

  async deleteNote(noteId: string): Promise<void> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      await notesRepository.deleteNote(noteId);
    }
    const rows = await NoteNestNative.dbQuery<{ file_path: string | null }>(
      'SELECT file_path FROM notes WHERE id = ?',
      [noteId]
    );
    const dlRows = await NoteNestNative.dbQuery<{ local_path: string }>(
      'SELECT local_path FROM downloads WHERE note_id = ?',
      [noteId]
    );
    for (const r of rows) {
      if (r.file_path) await NoteNestNative.deleteFile(r.file_path).catch(() => {});
    }
    for (const d of dlRows) {
      if (d.local_path) await NoteNestNative.deleteFile(d.local_path).catch(() => {});
    }
    await NoteNestNative.dbExecuteBatch([
      { sql: 'DELETE FROM bookmarks WHERE note_id = ?', params: [noteId] },
      { sql: 'DELETE FROM downloads WHERE note_id = ?', params: [noteId] },
      { sql: 'DELETE FROM ratings WHERE note_id = ?', params: [noteId] },
      { sql: 'DELETE FROM flashcards WHERE note_id = ?', params: [noteId] },
      { sql: 'DELETE FROM notes WHERE id = ?', params: [noteId] },
    ]);
  },

  // --- Bookmarks ---
  async toggleBookmark(userId: string, noteId: string): Promise<boolean> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      const next = await notesRepository.toggleBookmark(userId, noteId);
      // Mirror to local SQLite cache
      if (next) {
        await NoteNestNative.dbExecute(
          'INSERT OR IGNORE INTO bookmarks (id, user_id, note_id, created_at) VALUES (?,?,?,?)',
          [uid('bm'), userId, noteId, new Date().toISOString()]
        ).catch(() => {});
      } else {
        await NoteNestNative.dbExecute(
          'DELETE FROM bookmarks WHERE user_id = ? AND note_id = ?',
          [userId, noteId]
        ).catch(() => {});
      }
      return next;
    }
    const existing = await NoteNestNative.dbQuery(
      'SELECT id FROM bookmarks WHERE user_id = ? AND note_id = ?',
      [userId, noteId]
    );
    if (existing.length > 0) {
      await NoteNestNative.dbExecute(
        'DELETE FROM bookmarks WHERE user_id = ? AND note_id = ?',
        [userId, noteId]
      );
      return false;
    } else {
      await NoteNestNative.dbExecute(
        'INSERT INTO bookmarks (id, user_id, note_id, created_at) VALUES (?,?,?,?)',
        [uid('bm'), userId, noteId, new Date().toISOString()]
      );
      return true;
    }
  },

  async getBookmarkedNotes(userId: string): Promise<Note[]> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      try {
        return await notesRepository.getBookmarkedNotes(userId);
      } catch {
        // fallback to local SQLite cache when offline
      }
    }
    const rows = await NoteNestNative.dbQuery(
      `${NOTE_SELECT_BASE} WHERE b.id IS NOT NULL ORDER BY b.created_at DESC`,
      [userId, userId, userId]
    );
    return rows.map(mapNoteRow);
  },

  // --- Offline Downloads ---
  async downloadNoteOffline(userId: string, note: Note): Promise<{ localPath: string; fileSize: number }> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      const saved = await notesRepository.downloadNoteOffline(userId, note);
      // Also mirror into local SQLite downloads table for offline access without internet
      await NoteNestNative.dbExecute(
        `INSERT OR REPLACE INTO downloads (id, user_id, note_id, local_path, file_size_bytes, downloaded_at)
         VALUES (?,?,?,?,?,?)`,
        [uid('dl'), userId, note.id, saved.localPath, saved.fileSize, new Date().toISOString()]
      ).catch(() => {});
      return saved;
    }
    const saved = await NoteNestNative.saveOfflineFile(
      note.id,
      note.filePath,
      note.title,
      `${note.subjectName} • ${note.semesterName} • By ${note.authorName}`,
      note.contentBody || note.description
    );
    await NoteNestNative.dbExecute(
      `INSERT OR REPLACE INTO downloads (id, user_id, note_id, local_path, file_size_bytes, downloaded_at)
       VALUES (?,?,?,?,?,?)`,
      [uid('dl'), userId, note.id, saved.localPath, saved.fileSize, new Date().toISOString()]
    );
    await NoteNestNative.dbExecute(
      'UPDATE notes SET downloads_count = downloads_count + 1 WHERE id = ?',
      [note.id]
    );
    return { localPath: saved.localPath, fileSize: saved.fileSize };
  },

  async removeOfflineDownload(userId: string, noteId: string): Promise<void> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      await notesRepository.removeDownload(userId, noteId).catch(() => {});
    }
    const rows = await NoteNestNative.dbQuery<{ local_path: string }>(
      'SELECT local_path FROM downloads WHERE user_id = ? AND note_id = ?',
      [userId, noteId]
    );
    for (const r of rows) {
      if (r.local_path) await NoteNestNative.deleteFile(r.local_path).catch(() => {});
    }
    await NoteNestNative.dbExecute(
      'DELETE FROM downloads WHERE user_id = ? AND note_id = ?',
      [userId, noteId]
    );
  },

  async getOfflineNotes(userId: string): Promise<Note[]> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      try {
        return await notesRepository.getDownloadedNotes(userId);
      } catch {
        // offline fallback to local SQLite
      }
    }
    const rows = await NoteNestNative.dbQuery(
      `${NOTE_SELECT_BASE} WHERE d.id IS NOT NULL ORDER BY d.downloaded_at DESC`,
      [userId, userId, userId]
    );
    return rows.map(mapNoteRow);
  },

  // --- Ratings & Upvotes ---
  async toggleUpvote(userId: string, noteId: string): Promise<boolean> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      return notesRepository.toggleUpvote(userId, noteId);
    }
    const existing = await NoteNestNative.dbQuery<{ upvoted: number; rating: number }>(
      'SELECT upvoted, rating FROM ratings WHERE user_id = ? AND note_id = ?',
      [userId, noteId]
    );
    if (existing.length > 0 && Number(existing[0].upvoted) === 1) {
      await NoteNestNative.dbExecute(
        'UPDATE ratings SET upvoted = 0 WHERE user_id = ? AND note_id = ?',
        [userId, noteId]
      );
      await NoteNestNative.dbExecute(
        'UPDATE notes SET upvotes_count = MAX(0, upvotes_count - 1) WHERE id = ?',
        [noteId]
      );
      return false;
    } else {
      const prevRating = existing.length > 0 ? Number(existing[0].rating) : 0;
      await NoteNestNative.dbExecute(
        'INSERT OR REPLACE INTO ratings (id, user_id, note_id, rating, upvoted, created_at) VALUES (?,?,?,?,?,?)',
        [uid('rt'), userId, noteId, prevRating, 1, new Date().toISOString()]
      );
      await NoteNestNative.dbExecute(
        'UPDATE notes SET upvotes_count = upvotes_count + 1 WHERE id = ?',
        [noteId]
      );
      return true;
    }
  },

  async rateNote(userId: string, noteId: string, stars: number): Promise<void> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      await notesRepository.rateNote(userId, noteId, stars);
      return;
    }
    const existing = await NoteNestNative.dbQuery<{ upvoted: number; rating: number }>(
      'SELECT upvoted, rating FROM ratings WHERE user_id = ? AND note_id = ?',
      [userId, noteId]
    );
    const prevUpvoted = existing.length > 0 ? Number(existing[0].upvoted) : 0;
    const isNewRating = existing.length === 0 || Number(existing[0].rating) === 0;
    await NoteNestNative.dbExecute(
      'INSERT OR REPLACE INTO ratings (id, user_id, note_id, rating, upvoted, created_at) VALUES (?,?,?,?,?,?)',
      [uid('rt'), userId, noteId, stars, prevUpvoted, new Date().toISOString()]
    );
    const noteRows = await NoteNestNative.dbQuery<{ rating_avg: number; rating_count: number }>(
      'SELECT rating_avg, rating_count FROM notes WHERE id = ?',
      [noteId]
    );
    if (noteRows.length > 0) {
      const oldAvg = Number(noteRows[0].rating_avg);
      const oldCnt = Number(noteRows[0].rating_count);
      const newCnt = isNewRating ? oldCnt + 1 : Math.max(1, oldCnt);
      const newAvg = Number((((oldAvg * oldCnt) + stars) / (oldCnt + 1)).toFixed(1));
      await NoteNestNative.dbExecute(
        'UPDATE notes SET rating_avg = ?, rating_count = ? WHERE id = ?',
        [Math.min(5, newAvg), newCnt, noteId]
      );
    }
  },

  // --- Follows ---
  async isFollowing(followerId: string, authorId: string): Promise<boolean> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      return profileRepository.isFollowing(followerId, authorId).catch(() => false);
    }
    const rows = await NoteNestNative.dbQuery(
      'SELECT 1 FROM follows WHERE follower_id = ? AND author_id = ?',
      [followerId, authorId]
    );
    return rows.length > 0;
  },

  async toggleFollow(followerId: string, authorId: string): Promise<boolean> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      return profileRepository.toggleFollow(followerId, authorId);
    }
    const following = await this.isFollowing(followerId, authorId);
    if (following) {
      await NoteNestNative.dbExecute(
        'DELETE FROM follows WHERE follower_id = ? AND author_id = ?',
        [followerId, authorId]
      );
      return false;
    }
    await NoteNestNative.dbExecute(
      'INSERT OR IGNORE INTO follows (follower_id, author_id, created_at) VALUES (?,?,?)',
      [followerId, authorId, new Date().toISOString()]
    );
    return true;
  },

  async tipAuthorKarma(authorId: string, points = 25): Promise<void> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      await profileRepository.tipKarma(authorId, points);
      return;
    }
    await NoteNestNative.dbExecute(
      'UPDATE users SET karma_points = karma_points + ? WHERE id = ?',
      [points, authorId]
    );
  },

  // --- Notifications ---
  async getNotifications(userId: string): Promise<NotificationItem[]> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      try {
        return await notificationService.getNotifications(userId);
      } catch {
        // fallback to SQLite
      }
    }
    const rows = await NoteNestNative.dbQuery(
      'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    );
    return rows.map(r => ({
      id: String(r.id),
      userId: String(r.user_id),
      category: String(r.category) as NotificationItem['category'],
      badgeText: String(r.badge_text),
      title: String(r.title),
      body: String(r.body),
      noteId: r.note_id ? String(r.note_id) : null,
      isRead: Number(r.is_read ?? 0) === 1,
      createdAt: String(r.created_at),
    }));
  },

  async markNotificationRead(id: string): Promise<void> {
    if (isSupabaseConfigured) {
      await notificationService.markRead(id).catch(() => {});
      return;
    }
    await NoteNestNative.dbExecute('UPDATE notifications SET is_read = 1 WHERE id = ?', [id]);
  },

  async markAllNotificationsRead(userId: string): Promise<void> {
    if (isSupabaseConfigured) {
      await notificationService.markAllRead(userId).catch(() => {});
      return;
    }
    await NoteNestNative.dbExecute('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [userId]);
  },

  async dismissNotification(id: string): Promise<void> {
    if (isSupabaseConfigured) {
      await notificationService.dismiss(id).catch(() => {});
      return;
    }
    await NoteNestNative.dbExecute('DELETE FROM notifications WHERE id = ?', [id]);
  },

  // --- Exam Plan ---
  async getExamPlan(): Promise<ExamPlanItem[]> {
    await initializeDatabase();
    const rows = await NoteNestNative.dbQuery('SELECT * FROM exam_plan ORDER BY id ASC', []);
    return rows.map(r => ({
      id: String(r.id),
      dayLabel: String(r.day_label),
      title: String(r.title),
      subtitle: String(r.subtitle),
      status: String(r.status) as ExamPlanItem['status'],
    }));
  },

  async toggleExamPlanStatus(id: string): Promise<void> {
    const rows = await NoteNestNative.dbQuery<{ status: string }>('SELECT status FROM exam_plan WHERE id = ?', [id]);
    if (rows.length === 0) return;
    const next = rows[0].status === 'done' ? 'today' : 'done';
    await NoteNestNative.dbExecute('UPDATE exam_plan SET status = ? WHERE id = ?', [next, id]);
  },

  // --- Flashcards ---
  async getFlashcards(userId: string, noteId?: string): Promise<Flashcard[]> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      try {
        return await flashcardService.getFlashcards(userId, noteId);
      } catch {
        // fallback to SQLite
      }
    }
    const sql = noteId
      ? 'SELECT * FROM flashcards WHERE (user_id = ? OR user_id = "user_arun") AND note_id = ? ORDER BY created_at DESC'
      : 'SELECT * FROM flashcards WHERE (user_id = ? OR user_id = "user_arun") ORDER BY created_at DESC';
    const params = noteId ? [userId, noteId] : [userId];
    const rows = await NoteNestNative.dbQuery(sql, params);
    return rows.map(r => ({
      id: String(r.id),
      noteId: String(r.note_id),
      userId: String(r.user_id),
      tag: String(r.tag),
      question: String(r.question),
      hint: String(r.hint),
      answer: String(r.answer),
      formula: r.formula ? String(r.formula) : null,
      status: String(r.status ?? 'due') as FlashcardStatus,
      reviewCount: Number(r.review_count ?? 0),
      isBookmarked: Number(r.is_bookmarked ?? 0) === 1,
      createdAt: String(r.created_at),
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
    await initializeDatabase();
    if (isSupabaseConfigured) {
      return flashcardService.createFlashcard(input);
    }
    const id = uid('fc');
    const now = new Date().toISOString();
    await NoteNestNative.dbExecute(
      `INSERT INTO flashcards (id, note_id, user_id, tag, question, hint, answer, formula, status, review_count, is_bookmarked, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        id,
        input.noteId,
        input.userId,
        input.tag.trim() || 'KEY CONCEPT',
        input.question.trim(),
        input.hint.trim() || 'Review the core formula or definition from your note.',
        input.answer.trim(),
        input.formula?.trim() || null,
        'due',
        0,
        0,
        now,
      ]
    );
    return {
      id,
      noteId: input.noteId,
      userId: input.userId,
      tag: input.tag.trim() || 'KEY CONCEPT',
      question: input.question.trim(),
      hint: input.hint.trim() || 'Review the core formula or definition from your note.',
      answer: input.answer.trim(),
      formula: input.formula?.trim() || null,
      status: 'due',
      reviewCount: 0,
      isBookmarked: false,
      createdAt: now,
    };
  },

  async updateFlashcardStatus(id: string, status: FlashcardStatus): Promise<void> {
    if (isSupabaseConfigured) {
      await flashcardService.updateStatus(id, status).catch(() => {});
      return;
    }
    await NoteNestNative.dbExecute(
      'UPDATE flashcards SET status = ?, review_count = review_count + 1 WHERE id = ?',
      [status, id]
    );
  },

  async toggleFlashcardBookmark(id: string): Promise<void> {
    if (isSupabaseConfigured) {
      await flashcardService.toggleBookmark(id).catch(() => {});
      return;
    }
    await NoteNestNative.dbExecute(
      'UPDATE flashcards SET is_bookmarked = CASE WHEN is_bookmarked = 1 THEN 0 ELSE 1 END WHERE id = ?',
      [id]
    );
  },

  async generateFlashcardsFromNote(userId: string, note: Note): Promise<Flashcard[]> {
    const sections = (note.contentBody || note.description)
      .split('## ')
      .map(s => s.trim())
      .filter(Boolean);
    const created: Flashcard[] = [];
    for (const sec of sections.slice(0, 3)) {
      const lines = sec.split('\n').map(l => l.trim()).filter(Boolean);
      const heading = lines[0] || note.title;
      const body = lines.slice(1).join(' ') || note.description;
      const formulaLine = lines.find(l => l.includes('=') || l.includes('O(')) ?? '';
      const fc = await this.createFlashcard({
        userId,
        noteId: note.id,
        tag: note.subjectCode || 'AUTO SYNTHESIZED',
        question: `Explain the core principle of "${heading}" from ${note.title}.`,
        hint: `Focus on ${note.tags[0] || note.subjectName} definitions and equations.`,
        answer: body.slice(0, 260),
        formula: formulaLine || undefined,
      });
      created.push(fc);
    }
    return created;
  },

  // --- Quiz & Concept Simplifier ---
  async saveQuizResult(
    userId: string,
    noteId: string,
    noteTitle: string,
    score: number,
    totalQuestions: number
  ): Promise<void> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      await quizService.saveQuizResult(userId, noteId, noteTitle, score, totalQuestions).catch(() => {});
    }
    await NoteNestNative.dbExecute(
      'INSERT INTO quiz_results (id, user_id, note_id, note_title, score, total_questions, completed_at) VALUES (?,?,?,?,?,?,?)',
      [uid('qr'), userId, noteId, noteTitle, score, totalQuestions, new Date().toISOString()]
    );
  },

  async getQuizResults(userId: string): Promise<QuizResult[]> {
    await initializeDatabase();
    if (isSupabaseConfigured) {
      try {
        return await quizService.getQuizResults(userId);
      } catch {
        // fallback to local SQLite
      }
    }
    const rows = await NoteNestNative.dbQuery(
      'SELECT * FROM quiz_results WHERE user_id = ? ORDER BY completed_at DESC LIMIT 20',
      [userId]
    );
    return rows.map(r => ({
      id: String(r.id),
      userId: String(r.user_id),
      noteId: String(r.note_id),
      noteTitle: String(r.note_title),
      score: Number(r.score),
      totalQuestions: Number(r.total_questions),
      completedAt: String(r.completed_at),
    }));
  },

  getQuizQuestionsForNote(note: Note): QuizQuestion[] {
    if (note.id === 'note_thermo_unit3' || note.subjectId === 'sub_mech') {
      return [
        {
          id: 'q1',
          topicTag: 'Carnot Cycle',
          question: 'In an ideal Carnot engine operating between temperatures TH = 600 K and TC = 300 K, what is the maximum thermal efficiency?',
          diagramLabel: 'Hot Reservoir (600 K) → Cold Reservoir (300 K) • Ideal Reversible Cycle',
          options: ['25%', '50%', '66.7%', '75%'],
          correctIndex: 1,
          formula: 'η = 1 - (TC / TH) = 1 - (300 / 600) = 0.50 → 50%',
          explanation: 'A Carnot engine achieves the theoretical maximum efficiency determined solely by the absolute temperatures of the hot and cold reservoirs.',
          keyTakeaway: 'Temperatures MUST always be measured in Kelvin. A wider spread between reservoirs produces greater work extraction.',
          eli5Analogy: 'Think of a waterfall: the higher the drop from top (TH) to bottom (TC), the more energy the waterwheel can capture!',
        },
        {
          id: 'q2',
          topicTag: 'Clausius Inequality',
          question: 'For an internally reversible thermodynamic cycle, what is the value of the cyclic integral ∮(δQ / T)?',
          options: ['Strictly positive (> 0)', 'Always equals 0', 'Strictly negative (< 0)', 'Depends on working fluid'],
          correctIndex: 1,
          formula: '∮ (δQ / T)_rev = 0',
          explanation: 'Clausius inequality states ∮(δQ / T) ≤ 0, with equality holding strictly for internally reversible cycles.',
          keyTakeaway: 'If ∮(δQ / T) > 0, the cycle violates the Second Law and is physically impossible.',
          eli5Analogy: 'Walking around a closed loop on a hill brings you back to the exact same elevation (net entropy change = 0) if there is no friction!',
        },
        {
          id: 'q3',
          topicTag: 'Carnot Processes',
          question: 'Which pair of processes makes up the ideal Carnot cycle?',
          options: [
            'Two isobaric & two isochoric',
            'Two isothermal & two adiabatic',
            'Two isentropic & two isobaric',
            'One isothermal & three polytropic',
          ],
          correctIndex: 1,
          formula: 'Isothermal (T = const) + Adiabatic (δQ = 0)',
          explanation: 'Heat is transferred reversibly at constant temperatures TH and TC, while temperature changes occur reversibly without heat transfer (adiabatically).',
          keyTakeaway: 'All four processes in a Carnot cycle are internally reversible, preventing entropy generation.',
          eli5Analogy: 'Heat enters gently at one steady temperature, expands with insulated walls, exits gently at a lower steady temperature, and compresses back.',
        },
        {
          id: 'q4',
          topicTag: 'Entropy Principle',
          question: 'What happens to the total entropy of an isolated system during a real (irreversible) process?',
          options: ['It decreases', 'It stays constant', 'It increases (ΔS > 0)', 'It becomes zero'],
          correctIndex: 2,
          formula: 'ΔS_universe = ΔS_sys + ΔS_surr > 0',
          explanation: 'Friction, unrestrained expansion, and heat transfer across finite temperature differences all generate positive entropy.',
          keyTakeaway: 'Entropy is not conserved — it is generated in every real process.',
          eli5Analogy: 'Like a drop of ink spreading in water: it naturally disperses and never spontaneously gathers back into a neat drop.',
        },
        {
          id: 'q5',
          topicTag: 'Exam Numerical',
          question: 'If a Carnot engine operates between 327°C and 27°C, what is its efficiency?',
          options: ['91.7%', '50%', '45%', '60%'],
          correctIndex: 1,
          formula: 'TH = 327+273 = 600 K, TC = 27+273 = 300 K → η = 50%',
          explanation: 'Converting Celsius to Kelvin gives 600 K and 300 K, yielding η = 1 - 300/600 = 50%.',
          keyTakeaway: 'Never plug °C directly! 1 - 27/327 = 91.7% is the classic exam trap.',
          eli5Analogy: 'Celsius is just a shifted ruler; Kelvin measures true thermal height from absolute zero.',
        },
      ];
    }

    // Dynamic questions tailored to any other selected note
    return [
      {
        id: 'dq1',
        topicTag: note.subjectName,
        question: `Which primary topic is covered in "${note.title}"?`,
        options: [
          note.tags[0] || note.subjectName,
          'Medieval Art History',
          'Astrophysics Orbital Mechanics',
          'Organic Polymer Naming',
        ],
        correctIndex: 0,
        formula: `${note.subjectCode} • ${note.semesterName}`,
        explanation: `This study material focuses on ${note.tags.join(', ') || note.subjectName} for ${note.semesterName}.`,
        keyTakeaway: note.description,
        eli5Analogy: `Break "${note.title}" into small building blocks: first master the definitions, then practice one solved example.`,
      },
      {
        id: 'dq2',
        topicTag: note.tags[1] || 'Core Theory',
        question: `What is the best exam revision strategy for ${note.subjectName} (${note.subjectCode})?`,
        options: [
          'Memorize page numbers only',
          'Derive core equations & verify boundary conditions',
          'Skip units and assumptions',
          'Ignore solved numericals',
        ],
        correctIndex: 1,
        formula: 'Active Recall + Spaced Repetition',
        explanation: 'Understanding assumptions and verifying units prevents the most common exam mistakes.',
        keyTakeaway: 'Always check dimensions, edge cases, and assumptions in every derivation.',
        eli5Analogy: 'Learning formulas without assumptions is like using a map without checking which direction is North.',
      },
      {
        id: 'dq3',
        topicTag: 'Application',
        question: `How many pages of verified revision material are packaged in "${note.title}"?`,
        options: [`${note.pageCount} pages`, '200 pages', '1 page only', '500 pages'],
        correctIndex: 0,
        formula: `Format: ${note.format} • ${note.pageCount} pgs`,
        explanation: `This note contains ${note.pageCount} curated pages shared by ${note.authorName}.`,
        keyTakeaway: 'Download this note offline to review anytime without mobile data.',
        eli5Analogy: 'A compact, focused study pack beats a 900-page textbook the night before exams!',
      },
    ];
  },

  // --- AI Study Copilot (Local Study Engine + Optional Configurable Live API) ---
  async askStudyCopilot(
    note: Note,
    prompt: string
  ): Promise<{ text: string; formula?: string; citation: string; mode: 'live_api' | 'local_engine' }> {
    const prefs = await this.getPreferences();

    // If user explicitly configured a live OpenAI-compatible API endpoint & key, use it!
    if (prefs.aiApiEndpoint && prefs.aiApiKey) {
      try {
        const res = await fetch(prefs.aiApiEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${prefs.aiApiKey}`,
          },
          body: JSON.stringify({
            model: prefs.aiModel || 'gpt-4o-mini',
            messages: [
              {
                role: 'system',
                content: `You are NoteNest AI Study Copilot. Answer strictly grounded in this student note:\nTitle: ${note.title}\nContent:\n${note.contentBody}`,
              },
              { role: 'user', content: prompt },
            ],
            max_tokens: 320,
          }),
        });
        if (res.ok) {
          const json = await res.json();
          const reply = json?.choices?.[0]?.message?.content;
          if (reply) {
            return {
              text: String(reply).trim(),
              citation: `Live API • ${note.subjectCode}`,
              mode: 'live_api',
            };
          }
        }
      } catch {
        // Fall through cleanly to local study engine
      }
    }

    // Honest Local Study Engine grounded in the note's text
    const q = prompt.toLowerCase();
    const lines = (note.contentBody || note.description)
      .split('\n')
      .map(l => l.trim())
      .filter(Boolean);

    if (q.includes('carnot') || q.includes('efficiency') || q.includes('maximum')) {
      return {
        text: 'Because all four processes in a Carnot cycle are completely reversible with zero entropy generation from friction, turbulence, or unrestrained expansion, no heat engine between TH and TC can exceed its efficiency. Remember to always convert °C to Kelvin!',
        formula: 'η_rev = 1 - (TC / TH)',
        citation: `Local Engine • ${note.subjectCode}`,
        mode: 'local_engine',
      };
    }
    if (q.includes('entropy') || q.includes('clausius')) {
      return {
        text: 'Clausius Inequality states that the cyclic integral of δQ/T is ≤ 0 for any cycle. Equality (= 0) holds for reversible cycles, while real irreversible processes generate positive entropy (ΔS_universe > 0).',
        formula: '∮ (δQ / T) ≤ 0  |  dS = δQ_rev / T',
        citation: `Local Engine • ${note.subjectCode}`,
        mode: 'local_engine',
      };
    }

    // Match relevant lines from the note body
    const keywords = q.split(/\s+/).filter(w => w.length > 3);
    const matched = lines.filter(l => keywords.some(k => l.toLowerCase().includes(k)));
    const formulaLine = lines.find(l => l.includes('=') || l.includes('O('));
    const snippet = (matched.length > 0 ? matched.slice(0, 3) : lines.slice(0, 4))
      .map(l => l.replace(/^##\s*/, ''))
      .join(' ');

    return {
      text: `Grounded in "${note.title}": ${snippet}`,
      formula: formulaLine,
      citation: `Local Engine • ${note.subjectCode}`,
      mode: 'local_engine',
    };
  },
};
