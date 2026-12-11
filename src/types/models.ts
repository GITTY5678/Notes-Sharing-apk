export type ThemeMode = 'light' | 'dark';

export interface User {
  id: string;
  fullName: string;
  handle: string;
  email: string;
  phone: string;
  passwordHash: string;
  department: string;
  university: string;
  semester: string;
  bio: string;
  avatarUri: string | null;
  avatarInitials: string;
  avatarColor: string;
  githubUrl: string;
  linkedinUrl: string;
  websiteUrl: string;
  isVerified: boolean;
  rankLabel: string;
  karmaPoints: number;
  studyStreak: number;
  createdAt: string;
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  department: string;
  icon: string;
  color: string;
  isCustom: boolean;
  topicCount: number;
}

export interface Semester {
  id: string;
  name: string;
  shortName: string;
  orderIndex: number;
}

export interface Topic {
  id: string;
  subjectId: string;
  name: string;
}

export type NoteVisibility = 'private' | 'study_group' | 'class' | 'public';
export type NoteFormat = 'PDF' | 'Handwritten' | 'Image' | 'DOC' | 'TXT';

export interface Note {
  id: string;
  title: string;
  description: string;
  contentBody: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  semesterId: string;
  semesterName: string;
  tags: string[];
  format: NoteFormat;
  fileName: string;
  filePath: string | null;
  mimeType: string;
  fileSizeBytes: number;
  pageCount: number;
  visibility: NoteVisibility;
  authorId: string;
  authorName: string;
  authorUniversity: string;
  authorAvatarInitials: string;
  authorAvatarColor: string;
  authorVerified: boolean;
  isVerified: boolean;
  verifiedBy: string | null;
  viewsCount: number;
  downloadsCount: number;
  upvotesCount: number;
  ratingAvg: number;
  ratingCount: number;
  isTrending: boolean;
  accentColor: string;
  createdAt: string;
  updatedAt: string;
  // Computed per-user flags
  isBookmarked?: boolean;
  isDownloaded?: boolean;
  offlinePath?: string | null;
  userUpvoted?: boolean;
  userRating?: number | null;
}

export interface Bookmark {
  id: string;
  userId: string;
  noteId: string;
  createdAt: string;
}

export interface DownloadRecord {
  id: string;
  userId: string;
  noteId: string;
  localPath: string;
  fileSizeBytes: number;
  downloadedAt: string;
}

export interface RatingRecord {
  id: string;
  userId: string;
  noteId: string;
  rating: number;
  upvoted: boolean;
  createdAt: string;
}

export type NotificationCategory = 'verification' | 'reputation' | 'collaboration' | 'system';

export interface NotificationItem {
  id: string;
  userId: string;
  category: NotificationCategory;
  badgeText: string;
  title: string;
  body: string;
  noteId: string | null;
  isRead: boolean;
  createdAt: string;
}

export type FlashcardStatus = 'due' | 'learning' | 'mastered';

export interface Flashcard {
  id: string;
  noteId: string;
  userId: string;
  tag: string;
  question: string;
  hint: string;
  answer: string;
  formula: string | null;
  status: FlashcardStatus;
  reviewCount: number;
  isBookmarked: boolean;
  createdAt: string;
}

export interface QuizQuestion {
  id: string;
  topicTag: string;
  question: string;
  diagramLabel?: string;
  options: string[];
  correctIndex: number;
  formula: string;
  explanation: string;
  keyTakeaway: string;
  eli5Analogy: string;
}

export interface QuizResult {
  id: string;
  userId: string;
  noteId: string;
  noteTitle: string;
  score: number;
  totalQuestions: number;
  completedAt: string;
}

export interface UserPreferences {
  themeMode: ThemeMode;
  onboardingCompleted: boolean;
  pushNotifications: boolean;
  peerUpvotesNotif: boolean;
  studyRemindersNotif: boolean;
  offlineWifiOnly: boolean;
  aiApiEndpoint: string;
  aiApiKey: string;
  aiModel: string;
}

export interface ExamPlanItem {
  id: string;
  dayLabel: string;
  title: string;
  subtitle: string;
  status: 'done' | 'today' | 'queued';
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  formula?: string;
  citation?: string;
  timestamp: string;
}

export type SearchSuggestionCategory = 'author' | 'topic' | 'subject' | 'note';

export interface SearchSuggestion {
  category: SearchSuggestionCategory;
  id: string;
  label: string;
  subtitle?: string;
}

export interface SharedUserSummary {
  id: string;
  fullName: string;
  handle: string;
  department: string;
  university: string;
  avatarUri: string | null;
  avatarInitials: string;
  avatarColor: string;
}

export interface SharedNoteRecord {
  id: string;
  noteId: string;
  noteTitle: string;
  noteFormat: NoteFormat;
  subjectName: string;
  senderId: string;
  senderName: string;
  recipientId: string;
  recipientName: string;
  recipientDepartment: string;
  recipientInitials: string;
  recipientColor: string;
  message: string;
  createdAt: string;
}

export interface SearchFilters {
  query: string;
  subjectId: string | null;
  semesterId: string | null;
  authorId?: string | null;
  format: NoteFormat | null;
  sortBy: 'relevant' | 'rating' | 'downloads' | 'newest';
}
