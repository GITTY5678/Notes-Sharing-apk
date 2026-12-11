import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { NoteNestNative } from '../native/NoteNestNative';
import { Note, QuizQuestion } from '../types/models';
import { storageService } from './storageService';

export interface ExtractedConcept {
  term: string;
  definition: string;
  sentence: string;
  heading: string;
  formula?: string;
}

export interface DocumentContextResult {
  ok: boolean;
  reason?: 'empty' | 'scanned_pdf' | 'image_needs_ocr' | 'extraction_failed';
  errorMessage?: string;
  text: string;
  headings: string[];
  concepts: ExtractedConcept[];
  formulas: string[];
}

export interface QuizGenerationResult {
  ok: boolean;
  questions: QuizQuestion[];
  sourceMode: 'edge_function' | 'live_api' | 'document_grounded';
  notice?: string;
  errorMessage?: string;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'are', 'was', 'were',
  'have', 'has', 'had', 'not', 'but', 'you', 'your', 'they', 'their', 'which', 'what',
  'when', 'where', 'how', 'why', 'can', 'will', 'all', 'any', 'each', 'more', 'most',
  'other', 'some', 'such', 'only', 'than', 'then', 'also', 'used', 'using', 'based',
  'about', 'according', 'following', 'statement', 'correctly', 'describes', 'true',
  'false', 'note', 'notes', 'study', 'material', 'document', 'concept', 'topic',
]);

function tokenize(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 3 && !STOP_WORDS.has(w));
  return new Set(words);
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const w of a) {
    if (b.has(w)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function isMetadataStubOnly(text: string): boolean {
  const clean = text.trim();
  if (!clean) return true;
  if (clean.includes('## Key Metadata') && clean.includes('Attached File:')) {
    const withoutStub = clean.split('## Key Metadata')[0].trim();
    return withoutStub.length < 40;
  }
  return false;
}

/**
 * Extracts structured headings, concepts (term + definition/property), and formulas
 * strictly from the actual document text.
 */
export function extractDocumentConcepts(rawText: string): {
  headings: string[];
  concepts: ExtractedConcept[];
  formulas: string[];
} {
  const normalized = rawText
    .replace(/\r\n/g, '\n')
    .replace(/[•▪◦]/g, '- ')
    .trim();

  const lines = normalized.split('\n').map(l => l.trim()).filter(Boolean);
  const headings: string[] = [];
  const formulas: string[] = [];
  const concepts: ExtractedConcept[] = [];
  let currentHeading = 'Core Concepts';

  const seenTerms = new Set<string>();

  for (const line of lines) {
    // Detect headings (markdown ##, numbered headings, or short title lines without period)
    if (/^#{1,3}\s+/.test(line)) {
      currentHeading = line.replace(/^#{1,3}\s+/, '').trim();
      if (currentHeading && !headings.includes(currentHeading)) {
        headings.push(currentHeading);
      }
      continue;
    }
    if (
      line.length >= 3 &&
      line.length <= 55 &&
      !/^[-*]\s/.test(line) &&
      !line.endsWith('.') &&
      !line.includes('=') &&
      !/\b(is|are|follows|contains|represents|organizes|uses|defines)\b/i.test(line)
    ) {
      currentHeading = line.replace(/^\d+[\.)]\s*/, '').replace(/:$/, '').trim();
      if (currentHeading && !headings.includes(currentHeading)) {
        headings.push(currentHeading);
      }
      continue;
    }

    // Detect formulas / complexities
    if (
      (/[=≤≥<>]/.test(line) && line.length <= 120) ||
      /O\([^)]+\)/.test(line)
    ) {
      const f = line.replace(/^[-*]\s*/, '').trim();
      if (!formulas.includes(f)) formulas.push(f);
    }

    // Split multi-sentence paragraphs into candidate factual statements
    const cleanLine = line.replace(/^[-*]\s*/, '').replace(/^\d+[\.)]\s*/, '').trim();
    const sentences = cleanLine
      .split(/(?<=[.!?])\s+/)
      .map(s => s.trim())
      .filter(s => s.length >= 14);

    for (const sentence of sentences) {
      let term = '';
      let definition = '';

      // Pattern 1: "Term: Definition" or "Term - Definition"
      const colonMatch = sentence.match(/^([A-Za-z0-9][A-Za-z0-9\s/()+-]{1,42}?)\s*[:–—]\s+(.{8,})$/);
      if (colonMatch) {
        term = colonMatch[1].trim();
        definition = colonMatch[2].trim();
      }

      // Pattern 2: "<Subject> <verb> <predicate>"
      if (!term) {
        const verbMatch = sentence.match(
          /^([A-Za-z][A-Za-z0-9\s-]{1,40}?)\s+(follows?|is|are|represents?|contains?|organizes?|uses?|stores?|defines?|provides?|maintains?|allows?|handles?|operates?|executes?|prevents?|maps?|allocates?|schedules?|enforces?|supports?|consists?\s+of|divides?|occurs?|assigns?|synchronizes?|computes?|converts?|transfers?|enables?|implements?|measures?|controls?|separates?|combines?|replaces?|manages?|tracks?|connects?|describes?|determines?|requires?|ensures?|performs?|produces?|creates?|transforms?)\s+(.{3,})$/i
        );
        if (verbMatch) {
          term = verbMatch[1].trim();
          definition = `${verbMatch[2].trim()} ${verbMatch[3].trim()}`.replace(/\.$/, '').trim();
        }
      }

      if (term && definition) {
        const termKey = term.toLowerCase();
        if (!seenTerms.has(termKey) && term.split(/\s+/).length <= 7) {
          seenTerms.add(termKey);
          const formulaMatch =
            (/[=≤≥]|O\([^)]+\)/.test(sentence) ? sentence : undefined);
          concepts.push({
            term,
            definition: definition.replace(/\.$/, '').trim(),
            sentence: sentence.replace(/\.$/, '').trim(),
            heading: currentHeading,
            formula: formulaMatch,
          });
        }
      }
    }
  }

  return { headings, concepts, formulas };
}

/**
 * Validates generated quiz questions strictly against the actual source document text.
 * Rejects unrelated questions, duplicates, or questions unsupported by the source.
 */
export function validateQuizAgainstSource(
  questions: QuizQuestion[],
  sourceText: string
): QuizQuestion[] {
  const sourceTokens = tokenize(sourceText);
  if (sourceTokens.size === 0) return [];

  const valid: QuizQuestion[] = [];
  const acceptedQuestionTokens: Set<string>[] = [];

  for (const q of questions) {
    if (!q.question?.trim() || !Array.isArray(q.options) || q.options.length < 2) {
      continue;
    }
    if (q.correctIndex < 0 || q.correctIndex >= q.options.length) {
      continue;
    }

    const correctOpt = q.options[q.correctIndex] ?? '';
    const qTokens = tokenize(`${q.question} ${correctOpt} ${q.topicTag ?? ''}`);
    if (qTokens.size === 0) continue;

    // Require meaningful overlap with actual source document tokens
    let overlapCount = 0;
    for (const tok of qTokens) {
      if (sourceTokens.has(tok)) overlapCount++;
    }
    const overlapRatio = overlapCount / qTokens.size;
    if (overlapCount < 1 || overlapRatio < 0.25) {
      continue;
    }

    // Reject duplicate / near-duplicate questions
    const qOnlyTokens = tokenize(q.question);
    const isDuplicate = acceptedQuestionTokens.some(
      prev => jaccardSimilarity(prev, qOnlyTokens) >= 0.72
    );
    if (isDuplicate) continue;

    acceptedQuestionTokens.push(qOnlyTokens);
    valid.push(q);
  }

  return valid;
}

/**
 * Retrieves and preprocesses the real source text of a note (stored text, local PDF,
 * or remote Supabase Storage PDF). Never silently fabricates text for scanned PDFs or images.
 */
export async function extractNoteSourceContext(note: Note): Promise<DocumentContextResult> {
  const isImage =
    note.format === 'Image' ||
    note.mimeType?.startsWith('image/') ||
    /\.(png|jpg|jpeg|webp)$/i.test(note.fileName || '');

  let text = !isMetadataStubOnly(note.contentBody || '') ? (note.contentBody || '').trim() : '';

  // If no stored extracted text yet and this is a PDF, extract text directly from the PDF file
  if (!text && !isImage) {
    const isPdf =
      note.format === 'PDF' ||
      note.format === 'Handwritten' ||
      note.mimeType?.includes('pdf') ||
      (note.fileName || '').toLowerCase().endsWith('.pdf');

    if (isPdf) {
      let localPdfPath: string | null = null;
      if (note.offlinePath && (await NoteNestNative.fileExists(note.offlinePath))) {
        localPdfPath = note.offlinePath;
      } else if (
        note.filePath &&
        note.filePath.startsWith('/') &&
        (await NoteNestNative.fileExists(note.filePath))
      ) {
        localPdfPath = note.filePath;
      } else if (isSupabaseConfigured && note.filePath && !note.filePath.startsWith('/')) {
        const downloaded = await storageService
          .downloadNoteToLocal(note.filePath, note.id, note.fileName)
          .catch(() => null);
        if (downloaded?.localPath) {
          localPdfPath = downloaded.localPath;
        }
      }

      if (localPdfPath) {
        try {
          const extracted = await NoteNestNative.extractPdfText(localPdfPath);
          if (extracted.isScanned || extracted.text.trim().length < 25) {
            return {
              ok: false,
              reason: 'scanned_pdf',
              errorMessage:
                'No readable text could be extracted from this PDF. It appears to be a scanned or handwritten image PDF without embedded text.',
              text: '',
              headings: [],
              concepts: [],
              formulas: [],
            };
          }
          text = extracted.text.trim();
        } catch {
          return {
            ok: false,
            reason: 'extraction_failed',
            errorMessage:
              'Unable to read text from this PDF file. Please verify the file is not corrupted or password-protected and retry.',
            text: '',
            headings: [],
            concepts: [],
            formulas: [],
          };
        }
      }
    }
  }

  // Fallback to note description only if it contains substantial study content (not empty/image-only)
  if (!text && isImage) {
    if ((note.description || '').trim().length >= 60) {
      text = note.description.trim();
    } else {
      return {
        ok: false,
        reason: 'image_needs_ocr',
        errorMessage:
          'This note is an image file without extracted text. OCR or an AI Vision backend is required to generate questions from image notes.',
        text: '',
        headings: [],
        concepts: [],
        formulas: [],
      };
    }
  }

  if (!text && (note.description || '').trim().length >= 35) {
    text = note.description.trim();
  }

  if (!text || text.trim().length < 20) {
    return {
      ok: false,
      reason: 'empty',
      errorMessage:
        'This note does not contain enough readable text to generate study questions. Upload a text-based PDF or add detailed study content.',
      text: '',
      headings: [],
      concepts: [],
      formulas: [],
    };
  }

  const parsed = extractDocumentConcepts(text);
  return {
    ok: true,
    text,
    headings: parsed.headings,
    concepts: parsed.concepts,
    formulas: parsed.formulas,
  };
}

/**
 * Generates contextual multiple-choice questions strictly from the extracted document concepts.
 * Distractors are drawn strictly from other concepts inside the SAME document.
 */
export function buildGroundedQuizFromContext(
  note: Note,
  ctx: DocumentContextResult,
  requestedCount = 5
): { questions: QuizQuestion[]; notice?: string } {
  const concepts = ctx.concepts;
  if (concepts.length === 0) {
    return { questions: [] };
  }

  const questions: QuizQuestion[] = [];
  const allDefinitions = concepts.map(c => c.definition);
  const allTerms = concepts.map(c => c.term);

  // Pass 1: Definition / Property questions ("According to the notes, which statement best describes <Term>?")
  for (let i = 0; i < concepts.length && questions.length < requestedCount; i++) {
    const c = concepts[i];
    const distractors = allDefinitions
      .filter((d, idx) => idx !== i && d.toLowerCase() !== c.definition.toLowerCase())
      .slice(0, 3);

    if (distractors.length < 1) continue;
    const rawOptions = [c.definition, ...distractors];
    // Deterministic rotation so correct answer isn't always option A
    const shift = i % rawOptions.length;
    const rotated = [...rawOptions.slice(shift), ...rawOptions.slice(0, shift)];
    const correctIndex = rotated.indexOf(c.definition);

    questions.push({
      id: `${note.id}_def_${i}`,
      topicTag: c.heading || note.subjectName,
      question: `According to the notes, what accurately describes "${c.term}"?`,
      options: rotated,
      correctIndex,
      formula: c.formula || `${c.term} → ${c.definition}`,
      explanation: `From "${note.title}": ${c.sentence}.`,
      keyTakeaway: `${c.term}: ${c.definition}.`,
      eli5Analogy: `Remember "${c.term}" by associating it directly with: ${c.definition}.`,
    });
  }

  // Pass 2: Term-identification questions ("Which concept from the notes <definition>?") if more questions requested
  for (let i = 0; i < concepts.length && questions.length < requestedCount; i++) {
    const c = concepts[i];
    const distractors = allTerms
      .filter((t, idx) => idx !== i && t.toLowerCase() !== c.term.toLowerCase())
      .slice(0, 3);

    if (distractors.length < 2) continue;
    const rawOptions = [c.term, ...distractors];
    const shift = (i + 1) % rawOptions.length;
    const rotated = [...rawOptions.slice(shift), ...rawOptions.slice(0, shift)];
    const correctIndex = rotated.indexOf(c.term);

    questions.push({
      id: `${note.id}_term_${i}`,
      topicTag: c.heading || note.subjectName,
      question: `Which concept in these notes ${c.definition}?`,
      options: rotated,
      correctIndex,
      formula: c.formula || c.sentence,
      explanation: `The notes state: "${c.sentence}."`,
      keyTakeaway: `${c.term} — ${c.definition}.`,
      eli5Analogy: `Whenever you see "${c.definition}", think immediately of ${c.term}.`,
    });
  }

  const validated = validateQuizAgainstSource(questions, ctx.text);
  const notice =
    validated.length < requestedCount
      ? `Generated ${validated.length} source-verified ${validated.length === 1 ? 'question' : 'questions'} from the concepts available in this note (requested ${requestedCount}).`
      : undefined;

  return { questions: validated, notice };
}

export const aiStudyService = {
  extractNoteSourceContext,
  extractDocumentConcepts,
  validateQuizAgainstSource,
  buildGroundedQuizFromContext,

  async generateContextualQuiz(
    note: Note,
    requestedCount = 5
  ): Promise<QuizGenerationResult> {
    const ctx = await extractNoteSourceContext(note);
    if (!ctx.ok) {
      return {
        ok: false,
        questions: [],
        sourceMode: 'document_grounded',
        errorMessage: ctx.errorMessage,
      };
    }

    // 1. Try secure Supabase Edge Function (if deployed with server-side AI API key)
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase.functions.invoke('ai-study-copilot', {
          body: {
            action: 'quiz',
            noteTitle: note.title,
            subjectName: note.subjectName,
            sourceText: ctx.text.slice(0, 14000),
            count: requestedCount,
          },
        });
        if (!error && Array.isArray(data?.questions)) {
          const validated = validateQuizAgainstSource(data.questions as QuizQuestion[], ctx.text);
          if (validated.length > 0) {
            return {
              ok: true,
              questions: validated.slice(0, requestedCount),
              sourceMode: 'edge_function',
              notice:
                validated.length < requestedCount
                  ? `Generated ${validated.length} verified questions supported by this note.`
                  : undefined,
            };
          }
        }
      } catch {
        // Fall through cleanly to document-grounded generator
      }
    }

    // 2. Document-grounded local concept quiz generator (strictly from the selected note)
    const built = buildGroundedQuizFromContext(note, ctx, requestedCount);
    if (built.questions.length === 0) {
      return {
        ok: false,
        questions: [],
        sourceMode: 'document_grounded',
        errorMessage:
          'Not enough distinct definitions or facts were found in this note to build a verified multiple-choice quiz. Add more structured points to the note and retry.',
      };
    }

    return {
      ok: true,
      questions: built.questions,
      sourceMode: 'document_grounded',
      notice: built.notice,
    };
  },

  async generateContextualFlashcards(
    note: Note,
    maxCards = 6
  ): Promise<{
    ok: boolean;
    cards: Array<{ tag: string; question: string; hint: string; answer: string; formula?: string }>;
    sourceMode?: 'edge_function' | 'local_fallback';
    errorMessage?: string;
  }> {
    const ctx = await extractNoteSourceContext(note);
    if (!ctx.ok) {
      return { ok: false, cards: [], errorMessage: ctx.errorMessage };
    }

    // 1. Try built-in server-side AI Edge Function first
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase.functions.invoke('ai-study-copilot', {
          body: {
            action: 'flashcards',
            noteTitle: note.title,
            subjectName: note.subjectName,
            sourceText: ctx.text.slice(0, 14000),
            count: maxCards,
          },
        });
        if (!error && Array.isArray(data?.cards) && data.cards.length > 0) {
          const cleaned = data.cards
            .filter(
              (c: { question?: string; answer?: string }) =>
                c?.question?.trim() && c?.answer?.trim()
            )
            .slice(0, maxCards)
            .map((c: { tag?: string; question: string; hint?: string; answer: string; formula?: string }) => ({
              tag: c.tag?.trim() || note.subjectCode || 'CONCEPT',
              question: c.question.trim(),
              hint: c.hint?.trim() || `From ${note.title}`,
              answer: c.answer.trim(),
              formula: c.formula?.trim() || undefined,
            }));
          if (cleaned.length > 0) {
            return { ok: true, cards: cleaned, sourceMode: 'edge_function' };
          }
        }
      } catch {
        // Fall through cleanly to explicit local document-grounded fallback
      }
    }

    const cards = ctx.concepts.slice(0, maxCards).map(c => ({
      tag: c.heading || note.subjectCode || 'CONCEPT',
      question: `What do your notes state about "${c.term}"?`,
      hint: `Section: ${c.heading}`,
      answer: c.sentence,
      formula: c.formula,
    }));

    if (cards.length === 0) {
      return {
        ok: false,
        cards: [],
        errorMessage:
          'Could not extract enough distinct concepts from this note to create flashcards.',
      };
    }

    return { ok: true, cards, sourceMode: 'local_fallback' };
  },

  async answerQuestionFromNote(
    note: Note,
    prompt: string,
    history: Array<{ role: 'user' | 'assistant'; content: string }> = []
  ): Promise<{
    text: string;
    formula?: string;
    citation: string;
    mode: 'edge_function' | 'document_grounded';
  }> {
    const ctx = await extractNoteSourceContext(note);
    if (!ctx.ok) {
      return {
        text: ctx.errorMessage ?? 'Unable to read this document.',
        citation: `Extraction Notice • ${note.subjectCode}`,
        mode: 'document_grounded',
      };
    }

    // 1. Built-in NoteNest AI via secure Supabase Edge Function (multi-turn conversation)
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase.functions.invoke('ai-study-copilot', {
          body: {
            action: 'qa',
            noteTitle: note.title,
            subjectName: note.subjectName,
            sourceText: ctx.text.slice(0, 14000),
            prompt,
            history: history.slice(-6),
          },
        });
        if (!error && typeof data?.answer === 'string' && data.answer.trim()) {
          return {
            text: data.answer.trim(),
            formula: typeof data.formula === 'string' ? data.formula : undefined,
            citation: `NoteNest AI • ${note.subjectCode}`,
            mode: 'edge_function',
          };
        }
      } catch {
        // Fall through to explicitly labeled local document fallback
      }
    }

    // 2. Explicit local document-grounded fallback strictly from the selected note
    const qTokens = tokenize(prompt);
    const scoredConcepts = ctx.concepts
      .map(c => {
        const cTokens = tokenize(`${c.term} ${c.definition} ${c.heading}`);
        let score = 0;
        for (const t of qTokens) {
          if (cTokens.has(t)) score += 2;
        }
        return { concept: c, score };
      })
      .sort((a, b) => b.score - a.score);

    const relevant = scoredConcepts.filter(s => s.score > 0).slice(0, 3);
    if (relevant.length > 0) {
      const summary = relevant.map(r => `• ${r.concept.sentence}.`).join('\n');
      return {
        text: `From "${note.title}":\n${summary}`,
        formula: relevant[0].concept.formula,
        citation: `Local Fallback • ${note.subjectCode}`,
        mode: 'document_grounded',
      };
    }

    if (/summar|overview|key|main|point|topic|exam|tip/i.test(prompt)) {
      const top = ctx.concepts.slice(0, 4).map(c => `• ${c.sentence}.`).join('\n');
      return {
        text: top
          ? `Key points from "${note.title}":\n${top}`
          : `From "${note.title}": ${ctx.text.slice(0, 320)}`,
        formula: ctx.formulas[0],
        citation: `Local Fallback • ${note.subjectCode}`,
        mode: 'document_grounded',
      };
    }

    return {
      text: `I could not find information matching "${prompt}" inside "${note.title}". Try asking about: ${ctx.concepts
        .slice(0, 4)
        .map(c => c.term)
        .join(', ') || note.title}.`,
      citation: `Local Fallback • ${note.subjectCode}`,
      mode: 'document_grounded',
    };
  },
};
