/**
 * AI-written tips for skill-gap suggestions. The rule-based `reason` is always the fallback.
 * Generated in the background and cached in memory, so the dashboard never waits on the AI.
 * Only a drive label and skill names are sent: no student identity or personal data.
 */
const TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHE = 500;
const MAX_LEN = 220;
const cache = new Map(); // key -> { text, expires }
const inflight = new Set();

const SYSTEM_PROMPT = [
  'You are a campus placement coach. Write ONE short, encouraging tip (max 2 sentences, under 200 characters)',
  'telling a student how to close the listed skill gaps before applying, e.g. a project idea or topic to practise.',
  'No links, no promises about getting the job, no invented facts. Output only the tip.',
].join(' ');

const cacheKey = (s) => `${s.dedupeKey}|${(s.evidence?.missingSkills || []).join(',').toLowerCase()}`;

function sanitizeTip(raw) {
  if (typeof raw !== 'string') return null;
  const text = raw.replace(/^["'`\s]+|["'`\s]+$/g, '').replace(/\s+/g, ' ').trim();
  if (text.length < 15 || text.length > MAX_LEN) return null;
  if (/https?:\/\/|www\.|@|<|>/i.test(text)) return null;
  return text;
}

function cacheGet(key, now = Date.now()) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (hit.expires <= now) { cache.delete(key); return null; }
  return hit.text;
}

function cacheSet(key, text, now = Date.now()) {
  if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
  cache.set(key, { text, expires: now + TTL_MS });
}

async function generateTip(suggestion, callAi) {
  try {
    const call = callAi || require('../ai/aiClient').callAiWithQuotaAndRetry;
    const result = await call({
      systemPrompt: SYSTEM_PROMPT,
      userPrompt: `Drive: ${suggestion.title.replace(/^Close .*? for /, '')}\nMissing skills: ${(suggestion.evidence?.missingSkills || []).join(', ')}`,
      mode: 'text', timeoutMs: 6000, skipQuota: true, temperature: 0.5,
      model: process.env.AI_MODEL_FAST || process.env.AI_MODEL,
    });
    if (!result?.success) return null;
    return sanitizeTip(String(result.data || result.rawText || ''));
  } catch {
    return null;
  }
}

/** Attach cached tips now; start background generation for the rest. Never blocks, never throws. */
function enrichWithTips(suggestions, callAi) {
  return suggestions.map((s) => {
    if (s.type !== 'skill_gap') return s;
    const key = cacheKey(s);
    const tip = cacheGet(key);
    if (tip) return { ...s, tip };
    if (!inflight.has(key)) {
      inflight.add(key);
      generateTip(s, callAi).then((t) => { if (t) cacheSet(key, t); }).finally(() => inflight.delete(key));
    }
    return s;
  });
}

module.exports = { enrichWithTips, sanitizeTip, generateTip, cacheGet, cacheSet, cacheKey, _cache: cache };
