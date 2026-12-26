// Talks to the Grandpa AI API. Used by Ask RRF (api/chat.js) and the website editor (api/admin.js).
function authHeaders(key) {
  const name = (process.env.GRANDPA_AUTH_HEADER || 'Authorization').trim();
  const prefix = process.env.GRANDPA_AUTH_PREFIX ?? (name.toLowerCase() === 'authorization' ? 'Bearer' : '');
  return { [name]: prefix ? `${prefix} ${key}` : key };
}

// Grandpa AI accepts at most 8000 characters per message, so long instructions are sent as
// several system messages, split at line breaks.
const MAX_MSG = 7500;
export function systemMessages(text) {
  const parts = [];
  let cur = '';
  for (const line of String(text).split('\n')) {
    const add = cur ? `${cur}\n${line}` : line;
    if (add.length <= MAX_MSG) { cur = add; continue; }
    if (cur) parts.push(cur);
    cur = line.slice(0, MAX_MSG);
  }
  if (cur) parts.push(cur);
  return parts.map((content) => ({ role: 'system', content }));
}

// Note: Grandpa AI returns an empty answer when max_tokens is too small (400 was not enough), so 1500 is used.
// Accept a base address like https://example.com/v1 and add the standard chat path.
export function chatUrl(url) {
  const u = String(url || '').trim();
  return /\/v\d+\/?$/.test(u) ? `${u.replace(/\/$/, '')}/chat/completions` : u;
}

export async function callAI({ key, url, model, messages, opts = {} }, signal) {
  return fetch(chatUrl(url), {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...authHeaders(key) },
    body: JSON.stringify({ ...(model ? { model } : {}), messages, ...(opts.maxTokens === 0 ? {} : { max_tokens: opts.maxTokens || 1500 }), temperature: opts.temperature ?? 0.3 }),
  });
}

export function readText(data) {
  return (
    data?.choices?.[0]?.message?.content ??
    data?.choices?.[0]?.text ??
    data?.output_text ??
    data?.content?.[0]?.text ??
    data?.message?.content ??
    data?.reply ?? data?.response ?? data?.text ?? ''
  );
}
