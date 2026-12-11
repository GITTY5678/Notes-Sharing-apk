// Supabase Edge Function: ai-study-copilot (Built-in NoteNest AI Service)
// Supports Google Gemini (GEMINI_API_KEY) or OpenAI (OPENAI_API_KEY) via Supabase Secrets.
// NEVER store AI provider keys in the mobile app or APK.
//
// Deploy:
//   npx supabase secrets set GEMINI_API_KEY=your-gemini-key   # OR OPENAI_API_KEY=sk-...
//   npx supabase functions deploy ai-study-copilot

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

async function callLlm(params: {
  systemPrompt: string;
  userPrompt: string;
  history?: ChatTurn[];
  jsonMode?: boolean;
  signal: AbortSignal;
}): Promise<string> {
  const geminiKey = Deno.env.get('GEMINI_API_KEY');
  const openaiKey = Deno.env.get('OPENAI_API_KEY');

  if (geminiKey) {
    const model = Deno.env.get('GEMINI_MODEL') || 'gemini-2.0-flash';
    const contents = [
      ...(params.history ?? []).slice(-6).map(h => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.content }],
      })),
      { role: 'user', parts: [{ text: params.userPrompt }] },
    ];

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`,
      {
        method: 'POST',
        signal: params.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: params.systemPrompt }] },
          contents,
          generationConfig: {
            temperature: 0.25,
            maxOutputTokens: 1600,
            ...(params.jsonMode ? { responseMimeType: 'application/json' } : {}),
          },
        }),
      }
    );

    if (!res.ok) {
      throw new Error(`Gemini provider returned HTTP ${res.status}`);
    }
    const json = await res.json();
    return json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
  }

  if (openaiKey) {
    const model = Deno.env.get('OPENAI_MODEL') || 'gpt-4o-mini';
    const messages = [
      { role: 'system', content: params.systemPrompt },
      ...(params.history ?? []).slice(-6),
      { role: 'user', content: params.userPrompt },
    ];

    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      signal: params.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openaiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.25,
        ...(params.jsonMode ? { response_format: { type: 'json_object' } } : {}),
        messages,
        max_tokens: 1400,
      }),
    });

    if (!res.ok) {
      throw new Error(`OpenAI provider returned HTTP ${res.status}`);
    }
    const json = await res.json();
    return json?.choices?.[0]?.message?.content?.trim() ?? '';
  }

  throw new Error('NO_PROVIDER_KEY');
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const {
      action,
      noteTitle = '',
      subjectName = '',
      sourceText = '',
      count = 5,
      prompt = '',
      history = [],
    } = body ?? {};

    if (!sourceText || typeof sourceText !== 'string' || sourceText.trim().length < 20) {
      return new Response(
        JSON.stringify({ error: 'Insufficient readable text extracted from the selected note.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const trimmedSource = sourceText.slice(0, 14000);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);

    try {
      if (action === 'quiz') {
        const systemPrompt = [
          'You are NoteNest AI Study Copilot, an expert university exam tutor.',
          'Generate exam-oriented Multiple Choice and True/False questions USING ONLY facts, definitions, formulas, and concepts explicitly present in the provided student notes.',
          'NEVER include unrelated subjects or external facts absent from the notes.',
          'Return ONLY valid JSON: { "questions": [{ "id": "q1", "topicTag": "...", "question": "...", "options": ["...", "...", "...", "..."], "correctIndex": 0, "formula": "...", "explanation": "...", "keyTakeaway": "...", "eli5Analogy": "..." }] }.',
          `Generate up to ${Math.min(Math.max(Number(count) || 5, 1), 15)} non-duplicate questions across easy/medium/hard difficulty. If the source supports fewer questions, return only the supported ones.`,
        ].join(' ');

        const raw = await callLlm({
          systemPrompt,
          userPrompt: `Note Title: ${noteTitle}\nSubject: ${subjectName}\n\nSOURCE NOTES:\n${trimmedSource}`,
          jsonMode: true,
          signal: controller.signal,
        });
        const parsed = JSON.parse(raw || '{"questions":[]}');
        return new Response(JSON.stringify({ questions: parsed.questions ?? [] }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      if (action === 'flashcards') {
        const systemPrompt = [
          'You are NoteNest AI Study Copilot.',
          'Generate high-yield Q&A flashcards strictly from the provided student notes (definitions, key concepts, formulas, exam facts).',
          'Return ONLY valid JSON: { "cards": [{ "tag": "...", "question": "...", "hint": "...", "answer": "...", "formula": "..." }] }.',
          `Generate up to ${Math.min(Math.max(Number(count) || 6, 1), 12)} distinct, non-duplicate flashcards.`,
        ].join(' ');

        const raw = await callLlm({
          systemPrompt,
          userPrompt: `Note Title: ${noteTitle}\nSubject: ${subjectName}\n\nSOURCE NOTES:\n${trimmedSource}`,
          jsonMode: true,
          signal: controller.signal,
        });
        const parsed = JSON.parse(raw || '{"cards":[]}');
        return new Response(JSON.stringify({ cards: parsed.cards ?? [] }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      if (action === 'qa') {
        const systemPrompt = [
          'You are NoteNest AI Study Copilot, an interactive university study assistant.',
          'Use the provided student notes as your primary source. Answer clearly, concisely, and educationally with examples when helpful.',
          'If the student asks a follow-up question that goes beyond what is written in the selected notes, explicitly distinguish what comes from the selected notes versus general educational background.',
          `Active Note: "${noteTitle}" (${subjectName}).`,
          `SOURCE NOTES:\n${trimmedSource}`,
        ].join('\n');

        const answer = await callLlm({
          systemPrompt,
          userPrompt: String(prompt),
          history: Array.isArray(history) ? history : [],
          jsonMode: false,
          signal: controller.signal,
        });

        return new Response(JSON.stringify({ answer }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      return new Response(JSON.stringify({ error: 'Unsupported action' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    } finally {
      clearTimeout(timeout);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unexpected error';
    const status = msg === 'NO_PROVIDER_KEY' ? 503 : 500;
    return new Response(
      JSON.stringify({
        error:
          msg === 'NO_PROVIDER_KEY'
            ? 'Built-in AI provider secret (GEMINI_API_KEY or OPENAI_API_KEY) is not configured on the server.'
            : msg,
      }),
      { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
