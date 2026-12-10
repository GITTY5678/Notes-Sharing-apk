// Supabase Edge Function: share-note
// Serves a lightweight web fallback page for shared NoteNest links when the
// recipient does not have the Android/iOS app installed yet, and redirects
// installed devices into the native app via notenest://note/<id>.
//
// Deploy with:
//   npx supabase functions deploy share-note --no-verify-jwt

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

serve(async (req: Request) => {
  const url = new URL(req.url);
  const noteId = (url.searchParams.get('id') || '').trim();
  const isValid = /^[a-zA-Z0-9_-]{4,80}$/.test(noteId);

  if (!isValid) {
    return new Response(
      `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NoteNest — Invalid Link</title></head><body style="font-family:system-ui,sans-serif;background:#13131B;color:#E4E1ED;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;"><div style="max-width:420px;text-align:center;background:#1B1B23;border:1px solid #34343D;border-radius:20px;padding:28px;"><h2>Invalid Note Link</h2><p style="color:#CBC3D7;">This NoteNest link is missing a valid note ID.</p></div></body></html>`,
      { status: 400, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }

  const deepLink = `notenest://note/${encodeURIComponent(noteId)}`;
  const safeDeepLink = escapeHtml(deepLink);
  const safeId = escapeHtml(noteId);

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Open Note in NoteNest</title>
  <style>
    body { margin:0; padding:24px; font-family:system-ui,-apple-system,sans-serif; background:#13131B; color:#E4E1ED; display:flex; align-items:center; justify-content:center; min-height:100vh; }
    .card { max-width:420px; width:100%; background:#1B1B23; border:1px solid #34343D; border-radius:20px; padding:28px; text-align:center; box-sizing:border-box; }
    .badge { display:inline-block; background:#2A2342; color:#D0BCFF; font-size:11px; font-weight:700; padding:5px 12px; border-radius:999px; letter-spacing:0.6px; }
    h1 { font-size:22px; margin:14px 0 8px; }
    p { color:#CBC3D7; font-size:14px; line-height:1.5; margin:0 0 22px; }
    .btn { display:block; background:#D0BCFF; color:#23005C; text-decoration:none; font-weight:700; padding:14px 20px; border-radius:999px; font-size:15px; }
    .note { margin-top:16px; font-size:12px; color:#958EA0; }
  </style>
</head>
<body>
  <div class="card">
    <span class="badge">NOTENEST SHARED NOTE</span>
    <h1>Open this note in NoteNest</h1>
    <p>Tap below to view the full PDF, preview pages, bookmark, or save this study note offline inside the NoteNest app.</p>
    <a class="btn" href="${safeDeepLink}">Open in NoteNest</a>
    <p class="note">Note ID: ${safeId}<br/>If NoteNest is not installed yet, install the NoteNest APK on your Android device and tap this link again.</p>
  </div>
  <script>
    setTimeout(function() { window.location.href = ${JSON.stringify(deepLink)}; }, 250);
  </script>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
});
