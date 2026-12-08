/** Deterministic message drafts. Used directly now; an AI drafter can later replace it with this as fallback. */
const MAX_MESSAGE_LENGTH = 500;

const formatDeadline = (iso) =>
  new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true,
  });

function templateDraft(suggestion) {
  if (suggestion.action?.kind !== 'notify_students') return '';
  const label = suggestion.driveLabel || 'a campus drive';
  const when = suggestion.evidence?.deadline ? ` by ${formatDeadline(suggestion.evidence.deadline)} IST` : ' soon';
  return `Reminder: applications for ${label} close${when}. You are eligible but haven't applied yet. Apply from the Drives page before the deadline.`.slice(0, MAX_MESSAGE_LENGTH);
}

module.exports = { templateDraft, MAX_MESSAGE_LENGTH };

const SYSTEM_PROMPT = [
  'You write short in-app reminders from a college placement cell to students.',
  'Write one message, 2 sentences max, under 300 characters, friendly and clear.',
  'State the company and role, the deadline given, and that the student is eligible but has not applied.',
  'Do not invent facts, links, names, salaries or promises. Output only the message text.',
].join(' ');

/** Accept an AI draft only if it is plain, short and mentions the drive; otherwise return null. */
function sanitizeAiDraft(raw, suggestion) {
  if (typeof raw !== 'string') return null;
  const text = raw.replace(/^["'`\s]+|["'`\s]+$/g, '').replace(/\s+/g, ' ').trim();
  if (text.length < 20 || text.length > MAX_MESSAGE_LENGTH) return null;
  if (/https?:\/\/|www\.|@|<|>/i.test(text)) return null;
  const label = String(suggestion.driveLabel || '');
  const company = label.split(' - ')[0].trim().toLowerCase();
  if (company && !text.toLowerCase().includes(company)) return null;
  return text;
}

/**
 * Ask the AI to improve the template. `callAi` is injectable for tests. Only the drive label,
 * deadline and counts are sent: no student names or contact details. Never throws.
 */
async function aiDraft(suggestion, callAi) {
  try {
    const call = callAi || require('../ai/aiClient').callAiWithQuotaAndRetry;
    const deadline = suggestion.evidence?.deadline ? `${formatDeadline(suggestion.evidence.deadline)} IST` : 'soon';
    const result = await call({
      systemPrompt: SYSTEM_PROMPT,
      userPrompt: `Drive: ${suggestion.driveLabel}\nApplication deadline: ${deadline}`,
      mode: 'text',
      timeoutMs: 8000,
      skipQuota: true,
      temperature: 0.4,
      model: process.env.AI_MODEL_FAST || process.env.AI_MODEL,
    });
    if (!result?.success) return null;
    return sanitizeAiDraft(String(result.data || result.rawText || ''), suggestion);
  } catch {
    return null;
  }
}

module.exports.sanitizeAiDraft = sanitizeAiDraft;
module.exports.aiDraft = aiDraft;
