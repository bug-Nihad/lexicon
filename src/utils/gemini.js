const GEMINI_MODELS = ['gemini-2.5-flash-lite', 'gemini-2.5-flash'];
const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

async function callGemini(apiKey, prompt, { temperature = null } = {}) {
  if (!apiKey) return { ok: false, error: 'no-key' };

  let lastError = null;
  for (const model of GEMINI_MODELS) {
    try {
      const body = {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
      };
      if (temperature !== null) body.generationConfig = { temperature };

      const res = await fetch(`${BASE_URL}/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify(body),
      });

      const raw = await res.text();
      if (res.status === 401 || res.status === 403) return { ok: false, error: 'auth', detail: raw.slice(0, 200) };
      if (res.status === 429) return { ok: false, error: 'rate-limit' };
      if (!res.ok) { lastError = { ok: false, error: 'http', detail: `${res.status}: ${raw.slice(0, 200)}` }; continue; }

      let data;
      try { data = JSON.parse(raw); } catch { lastError = { ok: false, error: 'parse' }; continue; }

      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
      if (!text) { lastError = { ok: false, error: 'empty' }; continue; }

      return { ok: true, text: text.replace(/^["']|["']$/g, '') };
    } catch (e) {
      lastError = { ok: false, error: 'network', detail: e.message };
    }
  }
  return lastError ?? { ok: false, error: 'unknown' };
}

export async function generateSentence(apiKey, word, meaning) {
  return callGemini(
    apiKey,
    `Write exactly one natural example sentence (12-20 words) using the word "${word}" (meaning: ${meaning}) so its meaning is obvious from context. Only the sentence — no quotes, no commentary.`,
    { temperature: 1.1 }
  );
}

export async function lookupMeaning(apiKey, word) {
  return callGemini(
    apiKey,
    `Give a concise dictionary-style definition of the English word "${word}" — single most common meaning, plain everyday language, 4-12 words, lowercase, no articles at the start, don't repeat the word itself. Only the definition, nothing else.`
  );
}

export function geminiErrorMessage(err) {
  switch (err?.error) {
    case 'no-key':      return 'No Gemini API key saved. Go to Settings to add one.';
    case 'auth':        return 'API key rejected — check it is valid in Settings.';
    case 'rate-limit':  return 'Rate limit hit — wait a moment and try again.';
    case 'network':     return 'Network error — check your connection.';
    case 'empty':       return 'Model returned no response — try again.';
    default:            return `Request failed (${err?.detail ?? err?.error ?? 'unknown'}).`;
  }
}
