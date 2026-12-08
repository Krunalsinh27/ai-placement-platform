/** Student agent AI tip tests (no database, fake AI). Run: node tests/testStudentCareerExplain.js */
const assert = require('assert');
const E = require('../services/agent/studentCareerExplain');

const gap = { type: 'skill_gap', dedupeKey: 'skill-gap:d1', title: 'Close 1 skill gap for Acme - SDE', evidence: { missingSkills: ['Docker'] } };
const tip = 'Containerise a small project with Docker and add it to your portfolio this week.';

assert.strictEqual(E.sanitizeTip(`"${tip}"`), tip);
assert.strictEqual(E.sanitizeTip('short'), null);
assert.strictEqual(E.sanitizeTip('x'.repeat(300)), null);
assert.strictEqual(E.sanitizeTip('Learn Docker at https://x.example/course today for sure'), null);
assert.strictEqual(E.sanitizeTip('Mail me@x.com about Docker practice projects soon'), null);
assert.strictEqual(E.sanitizeTip(undefined), null);

// cache expiry
E.cacheSet('k', 'v', 1000);
assert.strictEqual(E.cacheGet('k', 1000 + 1000), 'v');
assert.strictEqual(E.cacheGet('k', 1000 + 25 * 3600 * 1000), null);

(async () => {
  let calls = 0; let prompt;
  const fake = async (a) => { calls += 1; prompt = a; return { success: true, rawText: tip }; };
  const first = E.enrichWithTips([gap, { type: 'drive_closing', dedupeKey: 'x', title: 't' }], fake);
  assert.strictEqual(first[0].tip, undefined, 'first call never waits on AI');
  assert.strictEqual(first[1].tip, undefined, 'only skill gaps get tips');
  E.enrichWithTips([gap], fake); // in flight: no second call
  await new Promise((r) => setTimeout(r, 20));
  assert.strictEqual(calls, 1, 'deduped in-flight generation');
  assert.ok(!/@|student/i.test(prompt.userPrompt), 'no personal data in prompt');
  assert.strictEqual(prompt.skipQuota, true);
  assert.strictEqual(E.enrichWithTips([gap], fake)[0].tip, tip, 'served from cache next time');
  assert.strictEqual(calls, 1);

  const bad = { ...gap, dedupeKey: 'skill-gap:d2' };
  E.enrichWithTips([bad], async () => { throw new Error('boom'); });
  E.enrichWithTips([{ ...bad, dedupeKey: 'skill-gap:d3' }], async () => ({ success: true, rawText: 'see https://x.io for tips on this' }));
  await new Promise((r) => setTimeout(r, 20));
  assert.strictEqual(E.cacheGet(E.cacheKey(bad)), null, 'failed/unsafe output is not cached');
  console.log('testStudentCareerExplain: all assertions passed');
})().catch((e) => { console.error(e); process.exit(1); });
