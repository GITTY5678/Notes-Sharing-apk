import { NoteNestNative } from '../native/NoteNestNative';

export const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    handle TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT DEFAULT '',
    password_hash TEXT NOT NULL,
    department TEXT DEFAULT 'Mechanical Engineering, B.Tech',
    university TEXT DEFAULT 'IIT Bombay',
    semester TEXT DEFAULT 'Semester 4',
    bio TEXT DEFAULT '',
    avatar_uri TEXT,
    avatar_initials TEXT NOT NULL,
    avatar_color TEXT NOT NULL,
    github_url TEXT DEFAULT '',
    linkedin_url TEXT DEFAULT '',
    website_url TEXT DEFAULT '',
    is_verified INTEGER DEFAULT 1,
    rank_label TEXT DEFAULT 'Verified Student',
    karma_points INTEGER DEFAULT 100,
    study_streak INTEGER DEFAULT 1,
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
    topic_count INTEGER DEFAULT 2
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
    file_size_bytes INTEGER DEFAULT 1200000,
    page_count INTEGER DEFAULT 12,
    visibility TEXT DEFAULT 'public',
    author_id TEXT NOT NULL,
    is_verified INTEGER DEFAULT 1,
    verified_by TEXT,
    views_count INTEGER DEFAULT 0,
    downloads_count INTEGER DEFAULT 0,
    upvotes_count INTEGER DEFAULT 0,
    rating_avg REAL DEFAULT 4.8,
    rating_count INTEGER DEFAULT 10,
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
];

// Simple deterministic hash for local/demo auth (not for remote production auth)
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

  const existing = await NoteNestNative.dbQuery<{ count: number }>(
    'SELECT COUNT(*) as count FROM users',
    []
  );

  if ((existing[0]?.count ?? 0) === 0) {
    await seedInitialData();
  }

  initialized = true;
}

async function seedInitialData(): Promise<void> {
  const now = new Date().toISOString();
  const demoPass = hashLocalPassword('NoteNest@123');

  const statements: Array<{ sql: string; params: unknown[] }> = [];

  // 1. Seed Users (Arun Kumar as default demo user + top campus contributors)
  const users = [
    [
      'user_arun',
      'Arun Kumar',
      '@arun_kumar24',
      'arun.kumar@iitb.ac.in',
      '+91 98765 43210',
      demoPass,
      'Mechanical Engineering, B.Tech',
      'IIT Bombay',
      'Semester 4',
      'Solid mechanics enthusiast, CAD specialist & Formula Student chassis lead. Sharing verified thermo revision notes!',
      null,
      'AK',
      '#3A2FD0',
      'https://github.com/arun-kumar24',
      'https://linkedin.com/in/arunkumar-iitb',
      'https://notenest.org/@arun_kumar',
      1,
      'Top Contributor',
      850,
      6,
      now,
    ],
    [
      'user_priya',
      'Priya Sharma',
      '@priya_sharma',
      'priya.sharma@iitd.ac.in',
      '+91 98111 22334',
      demoPass,
      'Mechanical Engineering, Final Year',
      'IIT Delhi',
      'Semester 8',
      'University Rank 1 topper. Sharing handwritten class notes, solved numericals, and semester cheat sheets to help juniors ace exams!',
      null,
      'PS',
      '#7C3AED',
      'https://github.com/priya-iitd',
      'https://linkedin.com/in/priyasharma-iitd',
      'https://notenest.org/@priya_sharma',
      1,
      'IIT Delhi Rank 1',
      4920,
      24,
      now,
    ],
    [
      'user_karan',
      'Karan Mehta',
      '@karan_bits',
      'karan.mehta@pilani.bits-pilani.ac.in',
      '+91 98222 33445',
      demoPass,
      'Computer Science & Engineering',
      'BITS Pilani',
      'Semester 6',
      'Algorithms, OS internals, and systems engineering notes. Competitive programmer and TA for DSA.',
      null,
      'KM',
      '#059669',
      'https://github.com/karan-bits',
      '',
      '',
      1,
      'Verified TA',
      3140,
      15,
      now,
    ],
    [
      'user_ananya',
      'Ananya Verma',
      '@ananya_ml',
      'ananya.verma@iisc.ac.in',
      '+91 98333 44556',
      demoPass,
      'Artificial Intelligence & ML',
      'IISc Bangalore',
      'Semester 5',
      'Deep learning derivations, matrix calculus, and neural architecture cheat sheets with clear geometric intuition.',
      null,
      'AV',
      '#D97706',
      'https://github.com/ananya-ml',
      '',
      '',
      1,
      'ML Scholar',
      2680,
      19,
      now,
    ],
    [
      'user_rahul',
      'Dr. Rahul Nair',
      '@dr_rahul',
      'rahul.nair@iitm.ac.in',
      '+91 98444 55667',
      demoPass,
      'Biotechnology & Robotics',
      'IIT Madras',
      'Semester 6',
      'Full-color flowcharts, annotated exam keys, and lab manuals for engineering and biotech courses.',
      null,
      'RN',
      '#2563EB',
      '',
      '',
      '',
      1,
      'Verified Author',
      2150,
      11,
      now,
    ],
  ];

  for (const u of users) {
    statements.push({
      sql: `INSERT OR IGNORE INTO users (
        id, full_name, handle, email, phone, password_hash, department, university, semester,
        bio, avatar_uri, avatar_initials, avatar_color, github_url, linkedin_url, website_url,
        is_verified, rank_label, karma_points, study_streak, created_at
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      params: u,
    });
  }

  // 2. Seed Subjects
  const subjects = [
    ['sub_mech', 'Mechanical Eng', 'ME201', 'Mechanical Engineering', 'cog', '#3A2FD0', 0, 5],
    ['sub_cs', 'Computer Science', 'CS204', 'Computer Science', 'cpu', '#7C3AED', 0, 6],
    ['sub_ai', 'AI & Neural Nets', 'AI301', 'Artificial Intelligence', 'brain', '#8127CF', 0, 3],
    ['sub_elec', 'Electronics', 'EC202', 'Electrical & Electronics', 'zap', '#D97706', 0, 3],
    ['sub_fluid', 'Fluid Mechanics', 'ME204', 'Mechanical Engineering', 'droplet', '#059669', 0, 4],
    ['sub_bio', 'Biotech', 'BT210', 'Biotechnology', 'dna', '#0D9488', 0, 2],
    ['sub_rob', 'Robotics', 'RB305', 'Robotics & Control', 'robot', '#2563EB', 0, 2],
  ];
  for (const s of subjects) {
    statements.push({
      sql: 'INSERT OR IGNORE INTO subjects (id, name, code, department, icon, color, is_custom, topic_count) VALUES (?,?,?,?,?,?,?,?)',
      params: s,
    });
  }

  // 3. Seed Semesters
  const semesters = [
    ['sem_1', 'Semester 1', 'Sem 1', 1],
    ['sem_2', 'Semester 2', 'Sem 2', 2],
    ['sem_3', 'Semester 3', 'Sem 3', 3],
    ['sem_4', 'Semester 4', 'Sem 4', 4],
    ['sem_5', 'Semester 5', 'Sem 5', 5],
    ['sem_6', 'Semester 6', 'Sem 6', 6],
    ['sem_7', 'Semester 7', 'Sem 7', 7],
    ['sem_8', 'Semester 8', 'Sem 8', 8],
  ];
  for (const sem of semesters) {
    statements.push({
      sql: 'INSERT OR IGNORE INTO semesters (id, name, short_name, order_index) VALUES (?,?,?,?)',
      params: sem,
    });
  }

  // 4. Seed Topics
  const topics = [
    ['top_1', 'sub_mech', 'Carnot Cycle & Entropy'],
    ['top_2', 'sub_mech', 'Clausius Inequality'],
    ['top_3', 'sub_cs', 'Graph Algorithms & Dijkstra'],
    ['top_4', 'sub_cs', 'Dynamic Programming'],
    ['top_5', 'sub_fluid', 'Bernoulli & Navier-Stokes'],
    ['top_6', 'sub_elec', 'K-Maps & Boolean Algebra'],
    ['top_7', 'sub_ai', 'Backpropagation & CNNs'],
  ];
  for (const t of topics) {
    statements.push({
      sql: 'INSERT OR IGNORE INTO topics (id, subject_id, name) VALUES (?,?,?)',
      params: t,
    });
  }

  // 5. Seed Notes (rich realistic academic content for preview, offline PDF generation & AI study!)
  const notes = [
    {
      id: 'note_thermo_unit3',
      title: 'Thermodynamics Unit 3: Complete Notes & Carnot Cycles',
      description: 'Comprehensive handwritten notes covering Carnot theorem, Clausius inequality, entropy balance diagrams, and solved past exam questions.',
      contentBody: `## 1. Second Law of Thermodynamics & Carnot Cycle
The Carnot cycle is an idealized reversible thermodynamic cycle consisting of four stages:
1. Reversible Isothermal Expansion (Heat Qin absorbed at TH)
2. Reversible Adiabatic Expansion (Temperature drops from TH to TC)
3. Reversible Isothermal Compression (Heat Qout rejected at TC)
4. Reversible Adiabatic Compression (Temperature rises back to TH)

## 2. Carnot Theorem & Maximum Thermal Efficiency
No heat engine operating between two thermal reservoirs can be more efficient than a reversible Carnot engine operating between the same reservoirs.
Formula: eta_rev = 1 - (TC / TH)
Important Exam Tip: Always convert temperatures from Celsius to Kelvin (K = C + 273.15) before computing efficiency, or marks are forfeited immediately!

## 3. Clausius Inequality & Entropy
For any cyclic process, the cyclic integral of dQ / T is less than or equal to zero:
Integral(dQ / T) <= 0
Equality holds strictly for internally reversible cycles. Entropy S is a state property defined by dS = (dQ_rev / T).
For an isolated system, delta S_universe = delta S_system + delta S_surroundings >= 0 (Principle of Increase of Entropy).

## 4. Solved University Numerical
An ideal Carnot engine operates between TH = 600 K and TC = 300 K.
Maximum Efficiency: eta = 1 - (300 / 600) = 0.50 = 50%.
If Qin = 1000 kJ, Work output W = 0.50 * 1000 = 500 kJ and Qout = 500 kJ.`,
      subjectId: 'sub_mech',
      subjectName: 'Mechanical Eng',
      subjectCode: 'ME201',
      semesterId: 'sem_4',
      semesterName: 'Semester 4',
      tags: ['Carnot Cycle', 'Entropy', 'Clausius', 'Exam Ready'],
      format: 'Handwritten',
      fileName: 'thermo_unit3_handwritten.pdf',
      fileSizeBytes: 2516582,
      pageCount: 12,
      authorId: 'user_priya',
      isVerified: 1,
      verifiedBy: 'Prof. Vanders Approved',
      viewsCount: 4820,
      downloadsCount: 3420,
      upvotesCount: 482,
      ratingAvg: 4.9,
      ratingCount: 128,
      isTrending: 1,
      accentColor: '#3A2FD0',
    },
    {
      id: 'note_dsa_graphs',
      title: 'Data Structures & Graph Algorithms: Complete Exam Summary',
      description: 'Detailed proof of Dijkstra, Floyd-Warshall, dynamic programming matrix formulas, and time complexity cheat sheet.',
      contentBody: `## 1. Graph Traversal Fundamentals
Breadth-First Search (BFS) uses a Queue and finds shortest paths in unweighted graphs in O(V + E) time.
Depth-First Search (DFS) uses recursion/stack for topological sort, cycle detection, and strongly connected components (Tarjan & Kosaraju).

## 2. Shortest Path Algorithms
- Dijkstra's Algorithm: Greedy algorithm for non-negative edge weights. With a binary min-heap, complexity is O((V + E) log V).
- Bellman-Ford: Handles negative edge weights and detects negative weight cycles in O(V * E).
- Floyd-Warshall: All-pairs shortest paths via DP recurrence dist[i][j] = min(dist[i][j], dist[i][k] + dist[k][j]) in O(V^3).

## 3. Minimum Spanning Trees
Kruskal's Algorithm sorts edges O(E log E) and uses Disjoint Set Union (DSU) with path compression and union by rank.
Prim's Algorithm grows the MST from a start vertex using a priority queue in O(E log V).

## 4. Dynamic Programming Patterns
Always define: (1) State definition, (2) Base cases, (3) Transition recurrence, (4) Iteration order and space optimization.`,
      subjectId: 'sub_cs',
      subjectName: 'Computer Science',
      subjectCode: 'CS204',
      semesterId: 'sem_4',
      semesterName: 'Semester 4',
      tags: ['Dijkstra', 'Graphs', 'DP', 'CS Core'],
      format: 'PDF',
      fileName: 'dsa_graph_algorithms_summary.pdf',
      fileSizeBytes: 1887436,
      pageCount: 18,
      authorId: 'user_karan',
      isVerified: 1,
      verifiedBy: 'CS Dept Verified',
      viewsCount: 3190,
      downloadsCount: 1840,
      upvotesCount: 365,
      ratingAvg: 4.9,
      ratingCount: 94,
      isTrending: 1,
      accentColor: '#7C3AED',
    },
    {
      id: 'note_backprop_cnn',
      title: 'Backpropagation & Convolutional Math Cheat Sheet',
      description: 'High-clarity vector formulas for midterms covering Jacobian chain rule, batch normalization gradients, and receptive field sizing.',
      contentBody: `## 1. Vectorized Backpropagation
For a linear layer Z = W X + b with loss L:
dL/dW = (dL/dZ) X^T
dL/db = sum(dL/dZ, axis=batch)
dL/dX = W^T (dL/dZ)

## 2. Activation Derivatives
- ReLU(z) = max(0, z) -> derivative is 1 for z > 0, else 0.
- Sigmoid(z) = 1 / (1 + e^-z) -> derivative is sigma(z)(1 - sigma(z)).
- Softmax + Cross-Entropy simplifies cleanly to: dL/dz = y_hat - y.

## 3. Convolution Output Dimensions
Given input size W, kernel K, padding P, stride S:
Output_size = floor((W - K + 2P) / S) + 1.

## 4. Vanishing Gradient Remedies
Use He initialization for ReLU, residual skip connections (ResNet), and LayerNorm/BatchNorm.`,
      subjectId: 'sub_ai',
      subjectName: 'AI & Neural Nets',
      subjectCode: 'AI301',
      semesterId: 'sem_5',
      semesterName: 'Semester 5',
      tags: ['Backprop', 'CNNs', 'Deep Learning', 'Formulas'],
      format: 'PDF',
      fileName: 'backprop_cnn_cheatsheet.pdf',
      fileSizeBytes: 1468006,
      pageCount: 8,
      authorId: 'user_ananya',
      isVerified: 1,
      verifiedBy: 'IISc AI Lab',
      viewsCount: 2740,
      downloadsCount: 1210,
      upvotesCount: 298,
      ratingAvg: 4.9,
      ratingCount: 76,
      isTrending: 1,
      accentColor: '#8127CF',
    },
    {
      id: 'note_thermo_formula_arun',
      title: 'Thermodynamics Formula Sheet & Exam Quick Revision',
      description: '4-page condensed formula sheet covering ideal gas laws, polytropic processes, Rankine cycle, and Maxwell relations.',
      contentBody: `## 1. First Law & Closed Systems
dQ = dU + dW
For reversible boundary work: W = Integral(P dV)
Polytropic process PV^n = C -> W = (P1V1 - P2V2) / (n - 1).

## 2. Steady Flow Energy Equation (SFEE)
h1 + V1^2/2 + gz1 + q = h2 + V2^2/2 + gz2 + w_shaft
Used for nozzles, diffusers, turbines, compressors, and throttling valves (isenthalpic: h1 = h2).

## 3. Maxwell Relations
(dT/dV)_S = -(dP/dS)_V
(dT/dP)_S = (dV/dS)_P
(dS/dV)_T = (dP/dT)_V
(dS/dP)_T = -(dV/dT)_P`,
      subjectId: 'sub_mech',
      subjectName: 'Mechanical Eng',
      subjectCode: 'ME201',
      semesterId: 'sem_4',
      semesterName: 'Semester 4',
      tags: ['Cheat Sheet', 'Formulas', 'Maxwell Relations'],
      format: 'PDF',
      fileName: 'thermo_formula_quick_rev.pdf',
      fileSizeBytes: 1258291,
      pageCount: 4,
      authorId: 'user_arun',
      isVerified: 1,
      verifiedBy: 'Verified by Campus',
      viewsCount: 2140,
      downloadsCount: 840,
      upvotesCount: 164,
      ratingAvg: 4.7,
      ratingCount: 52,
      isTrending: 0,
      accentColor: '#3A2FD0',
    },
    {
      id: 'note_fluid_lab_arun',
      title: 'Fluid Mechanics Lab Manual & Solved Viva Questions',
      description: 'Complete Bernoulli apparatus, Venturimeter, Orifice meter, and Reynolds number experiment observations with 40 viva answers.',
      contentBody: `## 1. Bernoulli's Equation
P / (rho g) + V^2 / (2g) + z = Constant along a streamline for steady, incompressible, inviscid flow.

## 2. Venturimeter Discharge Formula
Q_actual = Cd * (A1 * A2 / sqrt(A1^2 - A2^2)) * sqrt(2 g h)
Typical coefficient of discharge Cd lies between 0.95 and 0.98.

## 3. Reynolds Number Regimes (Pipe Flow)
Re = (rho * V * D) / mu
- Re < 2000: Laminar Flow
- 2000 <= Re <= 4000: Transitional Flow
- Re > 4000: Turbulent Flow`,
      subjectId: 'sub_fluid',
      subjectName: 'Fluid Mechanics',
      subjectCode: 'ME204',
      semesterId: 'sem_4',
      semesterName: 'Semester 4',
      tags: ['Lab Manual', 'Viva', 'Bernoulli', 'Venturimeter'],
      format: 'DOC',
      fileName: 'fluid_mechanics_lab_viva.pdf',
      fileSizeBytes: 3250585,
      pageCount: 15,
      authorId: 'user_arun',
      isVerified: 1,
      verifiedBy: 'ME Dept Verified',
      viewsCount: 5420,
      downloadsCount: 1920,
      upvotesCount: 312,
      ratingAvg: 4.9,
      ratingCount: 89,
      isTrending: 1,
      accentColor: '#059669',
    },
    {
      id: 'note_digital_logic_arun',
      title: 'Digital Logic Notes & Truth Tables (K-Maps)',
      description: 'Karnaugh maps up to 5 variables, combinational mux/decoder circuits, JK/D/T flip-flops, and synchronous counter design.',
      contentBody: `## 1. Boolean Algebra & De Morgan's Laws
(A + B)' = A' . B'
(A . B)' = A' + B'
NAND and NOR are universal gates capable of implementing any Boolean function.

## 2. Karnaugh Map Minimization
Group adjacent 1s in powers of 2 (1, 2, 4, 8). Wrap around edges! Include Don't-Care (X) cells only if they enlarge a group.

## 3. Sequential Circuits & Flip-Flops
- D Flip-Flop: Q(next) = D
- T Flip-Flop: Q(next) = T XOR Q
- JK Flip-Flop: Q(next) = J Q' + K' Q (eliminates SR invalid state).`,
      subjectId: 'sub_elec',
      subjectName: 'Electronics',
      subjectCode: 'EC202',
      semesterId: 'sem_3',
      semesterName: 'Semester 3',
      tags: ['K-Maps', 'Flip-Flops', 'Truth Tables'],
      format: 'PDF',
      fileName: 'digital_logic_kmaps.pdf',
      fileSizeBytes: 983040,
      pageCount: 10,
      authorId: 'user_arun',
      isVerified: 1,
      verifiedBy: 'Verified by Campus',
      viewsCount: 980,
      downloadsCount: 312,
      upvotesCount: 74,
      ratingAvg: 4.5,
      ratingCount: 28,
      isTrending: 0,
      accentColor: '#D97706',
    },
    {
      id: 'note_heat_transfer_priya',
      title: 'Heat & Mass Transfer Comprehensive Formula Guide',
      description: '1-page summary sheets covering Fourier conduction, convection Nusselt correlations, LMTD heat exchangers, and radiation view factors.',
      contentBody: `## 1. Conduction (Fourier's Law)
q = -k A (dT / dx)
Thermal resistance for a plane wall: R_cond = L / (k A).
For a hollow cylinder: R_cond = ln(r2/r1) / (2 pi k L).

## 2. Convection & Dimensionless Numbers
Newton's Law of Cooling: q = h A (Ts - T_inf)
Nusselt Number Nu = h L / k
Prandtl Number Pr = nu / alpha

## 3. Heat Exchangers
Q = U A F deltaT_lm
Counter-flow heat exchangers always have higher LMTD than parallel-flow for the same terminal temperatures.`,
      subjectId: 'sub_mech',
      subjectName: 'Mechanical Eng',
      subjectCode: 'ME302',
      semesterId: 'sem_5',
      semesterName: 'Semester 5',
      tags: ['Heat Transfer', 'Fourier', 'LMTD', 'Exam Ready'],
      format: 'PDF',
      fileName: 'heat_mass_transfer_guide.pdf',
      fileSizeBytes: 2150400,
      pageCount: 12,
      authorId: 'user_priya',
      isVerified: 1,
      verifiedBy: 'IIT Delhi Verified',
      viewsCount: 2890,
      downloadsCount: 2100,
      upvotesCount: 274,
      ratingAvg: 4.8,
      ratingCount: 67,
      isTrending: 0,
      accentColor: '#DC2626',
    },
    {
      id: 'note_genomics_crispr',
      title: 'Genomics & CRISPR Mechanism Flowcharts',
      description: 'Full color diagrams and annotated exam keys for CRISPR-Cas9 gene editing, PCR amplification, and RNA sequencing.',
      contentBody: `## 1. CRISPR-Cas9 Mechanism
Guide RNA (gRNA) directs the Cas9 endonuclease to a 20-nucleotide target sequence adjacent to a PAM motif (5'-NGG-3').
Cas9 creates a double-strand break (DSB) 3 bp upstream of PAM.

## 2. DNA Repair Pathways
- NHEJ (Non-Homologous End Joining): Error-prone, causes indels for gene knockout.
- HDR (Homology-Directed Repair): Precise insertion using a donor template.`,
      subjectId: 'sub_bio',
      subjectName: 'Biotech',
      subjectCode: 'BT210',
      semesterId: 'sem_5',
      semesterName: 'Semester 5',
      tags: ['CRISPR', 'Genomics', 'Flowcharts'],
      format: 'Handwritten',
      fileName: 'genomics_crispr_flowcharts.pdf',
      fileSizeBytes: 1740800,
      pageCount: 9,
      authorId: 'user_rahul',
      isVerified: 1,
      verifiedBy: 'Biotech Dept',
      viewsCount: 1450,
      downloadsCount: 890,
      upvotesCount: 142,
      ratingAvg: 4.8,
      ratingCount: 41,
      isTrending: 1,
      accentColor: '#0D9488',
    },
    {
      id: 'note_robotics_dh',
      title: 'Robotics Kinematics: DH Parameters & Matrix Transforms',
      description: 'Step-by-step Denavit-Hartenberg parameter tables, forward/inverse kinematics for 6-DOF manipulators, and Jacobian velocity mapping.',
      contentBody: `## 1. Denavit-Hartenberg (DH) Convention
Four parameters per link: theta_i (joint angle), d_i (link offset), a_i (link length), alpha_i (link twist).
Homogeneous Transformation: T = Rot_z(theta) Trans_z(d) Trans_x(a) Rot_x(alpha).

## 2. Inverse Kinematics & Singularities
Analytical (geometric/algebraic) vs Numerical (Newton-Raphson using Moore-Penrose pseudoinverse J+).
Singularities occur when det(J) = 0, causing loss of one or more degrees of freedom.`,
      subjectId: 'sub_rob',
      subjectName: 'Robotics',
      subjectCode: 'RB305',
      semesterId: 'sem_6',
      semesterName: 'Semester 6',
      tags: ['DH Parameters', 'Kinematics', 'Matrices'],
      format: 'PDF',
      fileName: 'robotics_dh_kinematics.pdf',
      fileSizeBytes: 2048000,
      pageCount: 19,
      authorId: 'user_rahul',
      isVerified: 1,
      verifiedBy: 'Robotics Club',
      viewsCount: 1120,
      downloadsCount: 640,
      upvotesCount: 95,
      ratingAvg: 4.7,
      ratingCount: 33,
      isTrending: 0,
      accentColor: '#2563EB',
    },
    {
      id: 'note_os_virtual_mem',
      title: 'Operating Systems: Virtual Memory, Paging & Deadlocks',
      description: 'Page replacement algorithms (LRU, Optimal, Clock), TLB effective access time calculations, and Banker algorithm solved examples.',
      contentBody: `## 1. Paging & Translation Lookaside Buffer (TLB)
Effective Access Time (EAT) = alpha * (t_TLB + t_mem) + (1 - alpha) * (t_TLB + 2 * t_mem)
where alpha is the TLB hit ratio.

## 2. Page Replacement Algorithms
- FIFO: Suffers from Belady's Anomaly.
- Optimal (OPT): Replaces page not used for longest future time.
- LRU: Approximates OPT using past recency; stack algorithm (no Belady's anomaly).

## 3. Deadlock Conditions (Coffman)
Mutual Exclusion, Hold and Wait, No Preemption, Circular Wait. Break any one to prevent deadlock.`,
      subjectId: 'sub_cs',
      subjectName: 'Computer Science',
      subjectCode: 'CS301',
      semesterId: 'sem_5',
      semesterName: 'Semester 5',
      tags: ['Operating Systems', 'Paging', 'Deadlocks'],
      format: 'PDF',
      fileName: 'os_virtual_memory_notes.pdf',
      fileSizeBytes: 1620000,
      pageCount: 14,
      authorId: 'user_karan',
      isVerified: 1,
      verifiedBy: 'Verified TA',
      viewsCount: 1680,
      downloadsCount: 920,
      upvotesCount: 158,
      ratingAvg: 4.8,
      ratingCount: 44,
      isTrending: 0,
      accentColor: '#4F46E5',
    },
  ];

  for (const n of notes) {
    statements.push({
      sql: `INSERT OR IGNORE INTO notes (
        id, title, description, content_body, subject_id, subject_name, subject_code,
        semester_id, semester_name, tags_json, format, file_name, file_path, mime_type,
        file_size_bytes, page_count, visibility, author_id, is_verified, verified_by,
        views_count, downloads_count, upvotes_count, rating_avg, rating_count,
        is_trending, accent_color, created_at, updated_at
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      params: [
        n.id,
        n.title,
        n.description,
        n.contentBody,
        n.subjectId,
        n.subjectName,
        n.subjectCode,
        n.semesterId,
        n.semesterName,
        JSON.stringify(n.tags),
        n.format,
        n.fileName,
        null,
        'application/pdf',
        n.fileSizeBytes,
        n.pageCount,
        'public',
        n.authorId,
        n.isVerified,
        n.verifiedBy,
        n.viewsCount,
        n.downloadsCount,
        n.upvotesCount,
        n.ratingAvg,
        n.ratingCount,
        n.isTrending,
        n.accentColor,
        now,
        now,
      ],
    });
  }

  // 6. Seed Bookmarks for Arun
  const bookmarks = [
    ['bm_1', 'user_arun', 'note_thermo_unit3', now],
    ['bm_2', 'user_arun', 'note_dsa_graphs', now],
    ['bm_3', 'user_arun', 'note_fluid_lab_arun', now],
  ];
  for (const b of bookmarks) {
    statements.push({
      sql: 'INSERT OR IGNORE INTO bookmarks (id, user_id, note_id, created_at) VALUES (?,?,?,?)',
      params: b,
    });
  }

  // 7. Seed Notifications matching Figma Notifications screen
  const notifications = [
    [
      'notif_1',
      'user_arun',
      'verification',
      'VERIFICATION',
      'Your upload "Thermodynamics Formula Sheet" received verified status by Prof. Sen!',
      'Tier 1 Academic badge unlocked for your Mechanical Engineering contribution.',
      'note_thermo_formula_arun',
      0,
      new Date(Date.now() - 25 * 60000).toISOString(),
    ],
    [
      'notif_2',
      'user_arun',
      'reputation',
      'REPUTATION',
      'Priya Sharma and 14 others upvoted your Fluid Mechanics Lab Manual',
      '+150 Study Karma added to your campus profile.',
      'note_fluid_lab_arun',
      0,
      new Date(Date.now() - 60 * 60000).toISOString(),
    ],
    [
      'notif_3',
      'user_arun',
      'collaboration',
      'COLLABORATION',
      'New edit suggestion on "Fluid Mechanics": Page 4 formula correction',
      'Review peer annotation on Venturimeter discharge coefficient.',
      'note_fluid_lab_arun',
      0,
      new Date(Date.now() - 3 * 3600000).toISOString(),
    ],
    [
      'notif_4',
      'user_arun',
      'system',
      'SYSTEM RELEASE',
      'NoteNest v2.4 Live: Offline PDF caching is now 2x faster for nighttime study sessions.',
      'Instant Cache Protocol enabled for all downloaded course notes.',
      null,
      1,
      new Date(Date.now() - 26 * 3600000).toISOString(),
    ],
  ];
  for (const nf of notifications) {
    statements.push({
      sql: `INSERT OR IGNORE INTO notifications (
        id, user_id, category, badge_text, title, body, note_id, is_read, created_at
      ) VALUES (?,?,?,?,?,?,?,?,?)`,
      params: nf,
    });
  }

  // 8. Seed Flashcards matching Figma AI Flashcards Mode
  const flashcards = [
    [
      'fc_1',
      'note_thermo_unit3',
      'user_arun',
      'CONCEPT & EQUATION',
      "What is Clausius' Theorem for any reversible cyclical heat process, and what is its mathematical expression?",
      'Think about the cyclic integral of heat transfer divided by absolute temperature T.',
      'For any internally reversible cyclic process, the cyclic integral of dQ/T equals zero. For irreversible cycles, it is strictly less than zero.',
      '∮ (δQ / T) ≤ 0  (equals 0 for reversible cycles)',
      'due',
      0,
      0,
      now,
    ],
    [
      'fc_2',
      'note_thermo_unit3',
      'user_arun',
      'CARNOT THEOREM',
      'What are the four reversible stages of an ideal Carnot heat engine cycle?',
      'Two processes are constant temperature, and two have zero heat transfer.',
      '1) Reversible Isothermal Expansion (at TH), 2) Reversible Adiabatic Expansion, 3) Reversible Isothermal Compression (at TC), 4) Reversible Adiabatic Compression.',
      'η_Carnot = 1 - (TC / TH)',
      'mastered',
      2,
      1,
      now,
    ],
    [
      'fc_3',
      'note_thermo_unit3',
      'user_arun',
      'EXAM PITFALL',
      'Why must temperatures be converted to Kelvin before applying the Carnot efficiency formula?',
      'Efficiency depends on absolute thermodynamic temperature scale.',
      'The Carnot efficiency ratio TC/TH is derived from the absolute Kelvin scale where 0 K is absolute zero. Using Celsius yields an invalid ratio.',
      'T(K) = T(°C) + 273.15',
      'learning',
      1,
      0,
      now,
    ],
    [
      'fc_4',
      'note_dsa_graphs',
      'user_arun',
      'GRAPH COMPLEXITY',
      "What is the time complexity of Dijkstra's shortest path algorithm with a binary min-heap, and when does it fail?",
      'Consider how many times vertices are popped and edges are relaxed.',
      'O((V + E) log V) with an adjacency list and binary min-heap. It fails when the graph contains negative edge weights.',
      'T(V, E) = O((V + E) log V)',
      'due',
      0,
      0,
      now,
    ],
    [
      'fc_5',
      'note_backprop_cnn',
      'user_arun',
      'CNN ARCHITECTURE',
      'How do you compute the spatial output size of a 2D convolution layer?',
      'Account for input width W, kernel K, padding P, and stride S.',
      'Subtract kernel size from input width, add twice the padding, divide by stride (floor), and add 1.',
      'Out = ⌊(W - K + 2P) / S⌋ + 1',
      'due',
      0,
      0,
      now,
    ],
  ];
  for (const fc of flashcards) {
    statements.push({
      sql: `INSERT OR IGNORE INTO flashcards (
        id, note_id, user_id, tag, question, hint, answer, formula, status, review_count, is_bookmarked, created_at
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      params: fc,
    });
  }

  // 9. Seed Follows
  statements.push({
    sql: 'INSERT OR IGNORE INTO follows (follower_id, author_id, created_at) VALUES (?,?,?)',
    params: ['user_arun', 'user_priya', now],
  });

  // 10. Seed Exam Plan matching Saved & Offline screen
  const examPlan = [
    ['ep_1', 'Day 1', 'Thermodynamics Unit 1 & 2', 'Completed • 4h session', 'done'],
    ['ep_2', 'Day 2', 'Unit 3 Core Derivations', 'In progress • 2 files offline', 'today'],
    ['ep_3', 'Day 3', 'Practice papers & Mock test', 'Scheduled for tomorrow', 'queued'],
  ];
  for (const ep of examPlan) {
    statements.push({
      sql: 'INSERT OR IGNORE INTO exam_plan (id, day_label, title, subtitle, status) VALUES (?,?,?,?,?)',
      params: ep,
    });
  }

  // 11. Default Preferences
  const prefs: Array<[string, string]> = [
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
  for (const [k, v] of prefs) {
    statements.push({
      sql: 'INSERT OR IGNORE INTO user_preferences (key, value) VALUES (?,?)',
      params: [k, v],
    });
  }

  await NoteNestNative.dbExecuteBatch(statements);
}
