// Supabase Edge Function: ai-study-copilot
// Deploy with: supabase functions deploy ai-study-copilot
// Set server-side secret (NEVER put in client .env):
//   supabase secrets set OPENAI_API_KEY=sk-...
//   supabase secrets set OPENAI_MODEL=gpt-4o-mini

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get('OPENAI_API_KEY');
    const model = Deno.env.get('OPENAI_MODEL') || 'gpt-4o-mini';

    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: 'AI provider key not configured on server.' }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const body = await req.json();
    const { action, noteTitle, subjectName, sourceText, count = 5, prompt = '' } = body ?? {};

    if (!sourceText || typeof sourceText !== 'string' || sourceText.trim().length < 20) {
      return new Response(
        JSON.stringify({ error: 'Insufficient source text extracted from the selected note.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const trimmedSource = sourceText.slice(0, 14000);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);

    try {
      if (action === 'quiz') {
        const systemPrompt = [
          'You are a strict university exam quiz generator.',
          'Generate multiple-choice questions USING ONLY facts, definitions, and concepts explicitly present in the provided student notes.',
          'NEVER include unrelated subjects or external facts absent from the notes.',
          'Return ONLY valid JSON: { "questions": [{ "id": "q1", "topicTag": "...", "question": "...", "options": ["...", "...", "...", "..."], "correctIndex": 0, "formula": "...", "explanation": "...", "keyTakeaway": "...", "eli5Analogy": "..." }] }.',
          `Generate up to ${Math.min(Math.max(Number(count) || 5, 1), 15)} non-duplicate questions. If the source only supports fewer questions, return only the supported ones.`,
        ].join(' ');

        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            temperature: 0.2,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: systemPrompt },
              {
                role: 'user',
                content: `Note Title: ${noteTitle}\nSubject: ${subjectName}\n\nSOURCE NOTES:\n${trimmedSource}`,
              },
            ],
          }),
        });

        if (!res.ok) {
          return new Response(
            JSON.stringify({ error: `AI provider returned HTTP ${res.status}` }),
            { status: res.status === 429 ? 429 : 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const json = await res.json();
        const parsed = JSON.parse(json.choices?.[0]?.message?.content || '{"questions":[]}');
        return new Response(JSON.stringify({ questions: parsed.questions ?? [] }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      if (action === 'qa') {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            temperature: 0.2,
            messages: [
              {
                role: 'system',
                content:
                  'Answer strictly using ONLY the provided student notes. Do not invent facts outside the notes. If the notes do not contain the answer, state that clearly.',
              },
              {
                role: 'user',
                content: `Note Title: ${noteTitle}\nSubject: ${subjectName}\n\nSOURCE NOTES:\n${trimmedSource}\n\nQUESTION: ${prompt}`,
              },
            ],
            max_tokens: 350,
          }),
        });

        if (!res.ok) {
          return new Response(
            JSON.stringify({ error: `AI provider returned HTTP ${res.status}` }),
            { status: res.status === 429 ? 429 : 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const json = await res.json();
        const answer = json.choices?.[0]?.message?.content?.trim() || '';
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
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Unexpected server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
