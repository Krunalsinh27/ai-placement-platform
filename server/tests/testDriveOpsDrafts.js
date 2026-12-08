/** Drive Ops draft tests (no database, no real AI). Run: node tests/testDriveOpsDrafts.js */
const assert = require('assert');
const { templateDraft, sanitizeAiDraft, aiDraft, MAX_MESSAGE_LENGTH } = require('../services/agent/driveOpsDrafts');

const s = {
  driveLabel: 'Acme - SDE', action: { kind: 'notify_students' },
  evidence: { deadline: '2026-12-09T12:00:00Z' },
};

const t = templateDraft(s);
assert.match(t, /Acme - SDE/);
assert.match(t, /IST/);
assert.strictEqual(templateDraft({ action: { kind: 'acknowledge' } }), '');

const good = 'Acme is hiring SDEs and applications close tonight. You are eligible but have not applied yet, so apply today!';
assert.strictEqual(sanitizeAiDraft(`"${good}"`, s), good, 'strips quotes');
assert.strictEqual(sanitizeAiDraft('Too short', s), null);
assert.strictEqual(sanitizeAiDraft('x'.repeat(MAX_MESSAGE_LENGTH + 1), s), null);
assert.strictEqual(sanitizeAiDraft('Acme closes soon, apply now at https://evil.example/apply today please', s), null, 'links rejected');
assert.strictEqual(sanitizeAiDraft('Email me at a@b.com about Acme drive deadline coming up fast', s), null, 'emails rejected');
assert.strictEqual(sanitizeAiDraft('Applications for another company close tonight, please apply now!', s), null, 'must name the company');
assert.strictEqual(sanitizeAiDraft(null, s), null);

(async () => {
  assert.strictEqual(await aiDraft(s, async () => ({ success: true, rawText: good })), good);
  assert.strictEqual(await aiDraft(s, async () => ({ success: false, status: 'disabled' })), null);
  assert.strictEqual(await aiDraft(s, async () => { throw new Error('boom'); }), null, 'never throws');
  let sent;
  await aiDraft(s, async (args) => { sent = args; return { success: false }; });
  assert.ok(!/student|@/i.test(sent.userPrompt.replace('Drive:', '')), 'prompt carries no student data');
  assert.strictEqual(sent.skipQuota, true);
  console.log('testDriveOpsDrafts: all assertions passed');
})().catch((e) => { console.error(e); process.exit(1); });
