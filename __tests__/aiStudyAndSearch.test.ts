import {
  aiStudyService,
  buildGroundedQuizFromContext,
  extractDocumentConcepts,
  extractNoteSourceContext,
  validateQuizAgainstSource,
} from '../src/services/aiStudyService';
import { deduplicateSuggestions } from '../src/services/searchService';
import { Note, QuizQuestion, SearchSuggestion } from '../src/types/models';

function makeNote(overrides: Partial<Note>): Note {
  return {
    id: 'note_test',
    title: 'Test Note',
    description: '',
    contentBody: '',
    subjectId: 'sub_1',
    subjectName: 'Computer Science',
    subjectCode: 'CS201',
    semesterId: 'sem_1',
    semesterName: 'Semester 3',
    tags: [],
    format: 'PDF',
    fileName: 'notes.pdf',
    filePath: null,
    mimeType: 'application/pdf',
    fileSizeBytes: 102400,
    pageCount: 5,
    visibility: 'public',
    authorId: 'u_1',
    authorName: 'Student',
    authorUniversity: 'University',
    authorAvatarInitials: 'ST',
    authorAvatarColor: '#3A2FD0',
    authorVerified: true,
    isVerified: true,
    verifiedBy: null,
    viewsCount: 0,
    downloadsCount: 0,
    upvotesCount: 0,
    ratingAvg: 0,
    ratingCount: 0,
    isTrending: false,
    accentColor: '#3A2FD0',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('Smart Search Autocomplete deduplication', () => {
  it('deduplicates suggestions case-insensitively across categories and enforces limit', () => {
    const raw: SearchSuggestion[] = [
      { category: 'author', id: '1', label: 'Asha Rao', subtitle: 'CSE' },
      { category: 'author', id: '2', label: 'asha rao ', subtitle: 'CSE' },
      { category: 'topic', id: 'Data Structures', label: 'Data Structures' },
      { category: 'topic', id: 'data structures', label: 'data structures' },
      { category: 'subject', id: 's1', label: 'Computer Science', subtitle: 'CS201' },
      { category: 'note', id: 'n1', label: 'Data Structures Trees & Stacks', subtitle: 'PDF' },
    ];
    const deduped = deduplicateSuggestions(raw, 10);
    expect(deduped).toHaveLength(4);
    expect(deduped.map(d => d.category)).toEqual(['author', 'topic', 'subject', 'note']);
  });
});

describe('Context-Aware AI Study Copilot & Quiz Generation', () => {
  const dsNote = makeNote({
    id: 'note_ds',
    title: 'Data Structures Complete Revision',
    subjectName: 'Data Structures',
    subjectCode: 'CS204',
    tags: ['Stacks', 'Queues', 'Trees', 'BST'],
    contentBody: `
## Data Structures
- Stack follows LIFO (Last In First Out) ordering for push and pop operations.
- Queue follows FIFO (First In First Out) ordering for enqueue and dequeue operations.
- Linked lists contain nodes connected through pointers for dynamic memory allocation.
- Trees represent hierarchical data organized into parent and child nodes.
- Binary search trees organize values according to left-smaller and right-greater ordering rules.
- Hash tables map keys to array buckets using a hash function for average O(1) lookup.
`,
  });

  const osNote = makeNote({
    id: 'note_os',
    title: 'Operating Systems Core Concepts',
    subjectName: 'Operating Systems',
    subjectCode: 'CS301',
    tags: ['Paging', 'Deadlocks', 'Virtual Memory'],
    contentBody: `
## Operating Systems
- Paging divides logical memory into fixed-size pages mapped to physical frames.
- Deadlock occurs when processes wait cyclically for resources held by each other.
- Virtual memory allows execution of processes larger than physical RAM using demand paging.
- Round Robin scheduling assigns each process a fixed time quantum in a circular queue.
- Semaphores synchronize concurrent processes using atomic wait and signal operations.
`,
  });

  it('generates Data Structures questions strictly grounded in Data Structures notes', async () => {
    const ctx = await extractNoteSourceContext(dsNote);
    expect(ctx.ok).toBe(true);
    expect(ctx.concepts.length).toBeGreaterThanOrEqual(5);

    const { questions } = buildGroundedQuizFromContext(dsNote, ctx, 10);
    expect(questions.length).toBeGreaterThanOrEqual(5);

    const combinedText = questions
      .map(q => `${q.question} ${q.options.join(' ')} ${q.explanation}`)
      .join(' ')
      .toLowerCase();

    expect(combinedText).toContain('stack');
    expect(combinedText).toContain('lifo');
    expect(combinedText).toContain('queue');
    expect(combinedText).toContain('fifo');
    expect(combinedText).toContain('linked lists');
    expect(combinedText).toContain('trees');
    expect(combinedText).toContain('binary search trees');

    // Must NOT contain unrelated subjects
    expect(combinedText).not.toContain('artificial intelligence');
    expect(combinedText).not.toContain('computer networks');
    expect(combinedText).not.toContain('deadlock');
    expect(combinedText).not.toContain('paging');

    // Every question has a valid correctIndex and non-empty explanation
    for (const q of questions) {
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThan(q.options.length);
      expect(q.explanation.length).toBeGreaterThan(10);
    }
  });

  it('generates completely distinct Operating Systems questions for OS notes', async () => {
    const ctx = await extractNoteSourceContext(osNote);
    expect(ctx.ok).toBe(true);
    const { questions } = buildGroundedQuizFromContext(osNote, ctx, 6);
    expect(questions.length).toBeGreaterThanOrEqual(5);

    const combinedText = questions
      .map(q => `${q.question} ${q.options.join(' ')}`)
      .join(' ')
      .toLowerCase();

    expect(combinedText).toContain('paging');
    expect(combinedText).toContain('deadlock');
    expect(combinedText).toContain('virtual memory');
    expect(combinedText).not.toContain('binary search trees');
    expect(combinedText).not.toContain('lifo');
  });

  it('rejects unrelated and duplicate questions during context validation', () => {
    const sourceText = dsNote.contentBody;
    const mixed: QuizQuestion[] = [
      {
        id: 'valid_1',
        topicTag: 'Data Structures',
        question: 'Which ordering rule does Stack follow?',
        options: ['LIFO', 'FIFO', 'Random', 'Priority'],
        correctIndex: 0,
        formula: 'Stack -> LIFO',
        explanation: 'Stack follows LIFO.',
        keyTakeaway: 'LIFO',
        eli5Analogy: 'Stack of plates',
      },
      {
        id: 'dup_1',
        topicTag: 'Data Structures',
        question: 'Which ordering rule does Stack follow?',
        options: ['LIFO', 'FIFO', 'Random', 'Priority'],
        correctIndex: 0,
        formula: 'Stack -> LIFO',
        explanation: 'Stack follows LIFO.',
        keyTakeaway: 'LIFO',
        eli5Analogy: 'Stack of plates',
      },
      {
        id: 'unrelated_1',
        topicTag: 'Computer Networks',
        question: 'Which OSI layer handles TCP congestion window routing?',
        options: ['Transport Layer', 'Physical Layer', 'Session Layer', 'Data Link'],
        correctIndex: 0,
        formula: 'TCP',
        explanation: 'Unrelated networking question.',
        keyTakeaway: 'TCP',
        eli5Analogy: 'Traffic light',
      },
    ];

    const validated = validateQuizAgainstSource(mixed, sourceText);
    expect(validated).toHaveLength(1);
    expect(validated[0].id).toBe('valid_1');
  });

  it('handles image-only and empty notes cleanly without generating generic questions', async () => {
    const imageNote = makeNote({
      id: 'note_img',
      title: 'Whiteboard Photo',
      format: 'Image',
      mimeType: 'image/jpeg',
      fileName: 'board.jpg',
      description: 'Photo',
      contentBody: '',
    });

    const imgResult = await aiStudyService.generateContextualQuiz(imageNote, 5);
    expect(imgResult.ok).toBe(false);
    expect(imgResult.questions).toHaveLength(0);
    expect(imgResult.errorMessage).toMatch(/image|OCR/i);

    const emptyPdf = makeNote({
      id: 'note_empty',
      title: 'Empty Upload',
      description: '',
      contentBody: '',
    });
    const emptyResult = await aiStudyService.generateContextualQuiz(emptyPdf, 5);
    expect(emptyResult.ok).toBe(false);
    expect(emptyResult.questions).toHaveLength(0);
  });

  it('extracts concepts cleanly from bullet-style notes', () => {
    const parsed = extractDocumentConcepts(dsNote.contentBody);
    expect(parsed.headings).toContain('Data Structures');
    expect(parsed.concepts.some(c => c.term.toLowerCase() === 'stack')).toBe(true);
    expect(parsed.concepts.some(c => c.term.toLowerCase() === 'queue')).toBe(true);
  });
});
