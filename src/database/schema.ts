import { NoteNestNative } from '../native/NoteNestNative';

export const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    handle TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT DEFAULT '',
    password_hash TEXT NOT NULL,
    department TEXT DEFAULT '',
    university TEXT DEFAULT '',
    semester TEXT DEFAULT '',
    bio TEXT DEFAULT '',
    avatar_uri TEXT,
    avatar_initials TEXT NOT NULL,
    avatar_color TEXT NOT NULL,
    github_url TEXT DEFAULT '',
    linkedin_url TEXT DEFAULT '',
    website_url TEXT DEFAULT '',
    is_verified INTEGER DEFAULT 1,
    rank_label TEXT DEFAULT 'Student',
    karma_points INTEGER DEFAULT 0,
    study_streak INTEGER DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS subjects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    code TEXT NOT NULL,
    department TEXT NOT NULL,
    icon TEXT DEFAULT 'book',
    color TEXT DEFAULT '#3A2FD0',
    is_custom INTEGER DEFAULT 0,
    topic_count INTEGER DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS semesters (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    short_name TEXT NOT NULL,
    order_index INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS topics (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL,
    name TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS notes (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    content_body TEXT NOT NULL,
    subject_id TEXT NOT NULL,
    subject_name TEXT NOT NULL,
    subject_code TEXT NOT NULL,
    semester_id TEXT NOT NULL,
    semester_name TEXT NOT NULL,
    tags_json TEXT DEFAULT '[]',
    format TEXT DEFAULT 'PDF',
    file_name TEXT NOT NULL,
    file_path TEXT,
    mime_type TEXT DEFAULT 'application/pdf',
    file_size_bytes INTEGER DEFAULT 0,
    page_count INTEGER DEFAULT 1,
    visibility TEXT DEFAULT 'public',
    author_id TEXT NOT NULL,
    is_verified INTEGER DEFAULT 0,
    verified_by TEXT,
    views_count INTEGER DEFAULT 0,
    downloads_count INTEGER DEFAULT 0,
    upvotes_count INTEGER DEFAULT 0,
    rating_avg REAL DEFAULT 0,
    rating_count INTEGER DEFAULT 0,
    is_trending INTEGER DEFAULT 0,
    accent_color TEXT DEFAULT '#3A2FD0',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS bookmarks (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    note_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE(user_id, note_id)
  )`,
  `CREATE TABLE IF NOT EXISTS downloads (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    note_id TEXT NOT NULL,
    local_path TEXT NOT NULL,
    file_size_bytes INTEGER DEFAULT 0,
    downloaded_at TEXT NOT NULL,
    UNIQUE(user_id, note_id)
  )`,
  `CREATE TABLE IF NOT EXISTS ratings (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    note_id TEXT NOT NULL,
    rating INTEGER DEFAULT 0,
    upvoted INTEGER DEFAULT 0,
    created_at TEXT NOT NULL,
    UNIQUE(user_id, note_id)
  )`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    category TEXT NOT NULL,
    badge_text TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    note_id TEXT,
    is_read INTEGER DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS flashcards (
    id TEXT PRIMARY KEY,
    note_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    tag TEXT NOT NULL,
    question TEXT NOT NULL,
    hint TEXT NOT NULL,
    answer TEXT NOT NULL,
    formula TEXT,
    status TEXT DEFAULT 'due',
    review_count INTEGER DEFAULT 0,
    is_bookmarked INTEGER DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS quiz_results (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    note_id TEXT NOT NULL,
    note_title TEXT NOT NULL,
    score INTEGER NOT NULL,
    total_questions INTEGER NOT NULL,
    completed_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS user_preferences (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS follows (
    follower_id TEXT NOT NULL,
    author_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (follower_id, author_id)
  )`,
  `CREATE TABLE IF NOT EXISTS exam_plan (
    id TEXT PRIMARY KEY,
    day_label TEXT NOT NULL,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL,
    status TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS note_shares (
    id TEXT PRIMARY KEY,
    note_id TEXT NOT NULL,
    sender_id TEXT NOT NULL,
    recipient_id TEXT NOT NULL,
    message TEXT DEFAULT '',
    created_at TEXT NOT NULL
  )`,
];

export function hashLocalPassword(raw: string): string {
  let hash = 5381;
  const salted = `notenest_local_v1:${raw}`;
  for (let i = 0; i < salted.length; i++) {
    hash = ((hash << 5) + hash + salted.charCodeAt(i)) >>> 0;
  }
  return `local_sha_${hash.toString(16)}`;
}

let initialized = false;

export async function initializeDatabase(): Promise<void> {
  if (initialized) return;

  await NoteNestNative.dbExecuteBatch(
    SCHEMA_STATEMENTS.map(sql => ({ sql, params: [] }))
  );

  // One-time cleanup of any legacy sample/mock seed rows from prior installs
  const cleanupStatements: Array<{ sql: string; params: unknown[] }> = [
    {
      sql: `DELETE FROM bookmarks WHERE id IN ('bm_1','bm_2','bm_3')`,
      params: [],
    },
    {
      sql: `DELETE FROM notifications WHERE id IN ('notif_1','notif_2','notif_3','notif_4')`,
      params: [],
    },
    {
      sql: `DELETE FROM flashcards WHERE id IN ('fc_1','fc_2','fc_3','fc_4','fc_5')`,
      params: [],
    },
    {
      sql: `DELETE FROM exam_plan WHERE id IN ('ep_1','ep_2','ep_3')`,
      params: [],
    },
    {
      sql: `DELETE FROM follows WHERE follower_id = 'user_arun'`,
      params: [],
    },
    {
      sql: `DELETE FROM topics WHERE id IN ('top_1','top_2','top_3','top_4','top_5','top_6','top_7')`,
      params: [],
    },
    {
      sql: `DELETE FROM notes WHERE id IN (
        'note_thermo_unit3','note_dsa_graphs','note_backprop_cnn','note_thermo_formula_arun',
        'note_fluid_lab_arun','note_digital_logic_arun','note_heat_transfer_priya',
        'note_genomics_crispr','note_robotics_dh','note_os_virtual_mem'
      )`,
      params: [],
    },
    {
      sql: `DELETE FROM users WHERE id IN ('user_arun','user_priya','user_karan','user_ananya','user_rahul')`,
      params: [],
    },
    {
      sql: `DELETE FROM subjects WHERE id IN ('sub_mech','sub_cs','sub_ai','sub_elec','sub_fluid','sub_bio','sub_rob')`,
      params: [],
    },
  ];

  // Ensure default UI preferences exist
  const defaultPrefs: Array<[string, string]> = [
    ['themeMode', 'light'],
    ['onboardingCompleted', 'false'],
    ['pushNotifications', 'true'],
    ['peerUpvotesNotif', 'true'],
    ['studyRemindersNotif', 'true'],
    ['offlineWifiOnly', 'false'],
    ['aiApiEndpoint', ''],
    ['aiApiKey', ''],
    ['aiModel', 'gpt-4o-mini'],
  ];
  for (const [k, v] of defaultPrefs) {
    cleanupStatements.push({
      sql: 'INSERT OR IGNORE INTO user_preferences (key, value) VALUES (?,?)',
      params: [k, v],
    });
  }

  await NoteNestNative.dbExecuteBatch(cleanupStatements);
  initialized = true;
}
