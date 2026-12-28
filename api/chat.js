// Vercel serverless function: POST /api/chat
// Sends a visitor's question to the Grandpa AI API with RRF's knowledge.
// The API key stays on the server (Vercel environment variable), never in the website.
//
// Environment variables (Vercel → Project → Settings → Environment Variables):
//   GRANDPA_API_KEY   the secret key (required)
//   GRANDPA_API_URL   the full chat endpoint, e.g. https://api.example.com/v1/chat/completions (required)
//   GRANDPA_MODEL     the model name (if the API needs one)
//   ALLOWED_ORIGINS   optional, comma-separated extra site addresses allowed to call this API
//   GRANDPA_AUTH_HEADER  optional, the header the key goes in if not "Authorization" (e.g. x-api-key)
//   GRANDPA_AUTH_PREFIX  optional, the word before the key (default "Bearer" for Authorization, none otherwise)
import { buildContext } from '../src/ai-context.mjs';
import { callAI, readText, systemMessages } from '../src/ai-client.mjs';

let CONTEXT;
const hits = new Map(); // simple per-visitor rate limit (best effort)

function allowed(req) {
  const origin = req.headers.origin;
  if (!origin) return false;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  let oh;
  try { oh = new URL(origin).host; } catch { return false; }
  const extra = (process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  return oh === host || extra.some((e) => e === origin || e === oh);
}

function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 15;
}

const redact = (text, key) => String(text || '').split(key).join('[key]').replace(/\s+/g, ' ').slice(0, 300);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!allowed(req)) return res.status(403).json({ error: 'origin' });

  const { GRANDPA_API_KEY: key, GRANDPA_API_URL: url, GRANDPA_MODEL: model } = process.env;
  if (!key || !url) return res.status(503).json({ error: 'not_configured' });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (limited(ip)) return res.status(429).json({ error: 'busy' });

  let body;
  try { body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}; } catch { return res.status(400).json({ error: 'input' }); }
  const messages = (Array.isArray(body.messages) ? body.messages : [])
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-10)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 600) }));
  if (!messages.length || messages[messages.length - 1].role !== 'user') return res.status(400).json({ error: 'input' });

  try { CONTEXT ||= buildContext(); } catch (e) {
    console.error('Knowledge files missing', e?.message || e);
    return res.status(500).json({ error: 'knowledge' });
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20_000);
  try {
    const r = await callAI({ key, url, model, messages: [...systemMessages(CONTEXT.system), ...messages] }, ctrl.signal);
    if (!r.ok) {
      const raw = await r.text();
      console.error('Grandpa AI error', r.status, redact(raw, key));
      // Only the short error code goes out (for example "rate_limit"), never the message
      let code = ''; try { code = String(JSON.parse(raw).error?.code || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 40); } catch {}
      return res.status(502).json({ error: 'upstream', status: r.status, code });
    }
    const text = String(readText(await r.json())).trim();
    if (!text) return res.status(502).json({ error: 'empty' });
    return res.status(200).json({ reply: text.slice(0, 2000) });
  } catch (e) {
    console.error('Grandpa AI request failed', e?.name || e);
    return res.status(504).json({ error: 'timeout' });
  } finally {
    clearTimeout(timer);
  }
}
