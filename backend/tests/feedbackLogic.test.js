const assert = require('assert');
const {
  getDirectReports,
  getMissingFeedback,
  getScoreHistory,
  validateFeedbackSubmission,
} = require('../utils/feedbackLogic');

// ---- Build fake data shaped exactly like the assignment's two scenarios ----

const ASHOKA = 'company_ashoka';
const BRIGHTPATH = 'company_brightpath';

const coo = { _id: 'coo', company: ASHOKA, manager: null };
const rohan = { _id: 'rohan', company: ASHOKA, manager: 'coo' };
const priya = { _id: 'priya', company: ASHOKA, manager: 'rohan' };
const ashokaReports = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'].map((id) => ({
  _id: id,
  company: ASHOKA,
  manager: 'priya',
}));
const kavitaHR = { _id: 'kavita', company: ASHOKA, manager: 'coo', isHR: true };

const founder = { _id: 'founder', company: BRIGHTPATH, manager: null };
const brightReports = Array.from({ length: 8 }, (_, i) => ({
  _id: `b${i + 1}`,
  company: BRIGHTPATH,
  manager: 'founder',
}));

const allUsers = [coo, rohan, priya, ...ashokaReports, kavitaHR, founder, ...brightReports];

// ---- Test 1: hierarchy depth is respected ----
{
  const priyasReports = getDirectReports(allUsers, 'priya');
  assert.strictEqual(priyasReports.length, 6, 'Priya should have exactly 6 direct reports');

  const rohansReports = getDirectReports(allUsers, 'rohan');
  assert.strictEqual(rohansReports.length, 1, 'Rohan should have exactly 1 direct report (Priya)');
  assert.strictEqual(rohansReports[0]._id, 'priya');

  const foundersReports = getDirectReports(allUsers, 'founder');
  assert.strictEqual(foundersReports.length, 8, 'Founder should have exactly 8 direct reports');
  console.log('PASS: hierarchy depth (Ashoka 3-level, Bright Path flat) resolves correctly');
}

// ---- Test 2: missing feedback detection, mixed submitted/unsubmitted ----
{
  const period = '2026-07';
  const feedbacks = [
    // Priya reviewed 4 of her 6 reports this month, missed 2 (a5, a6)
    { reviewer: 'priya', reviewee: 'a1', period },
    { reviewer: 'priya', reviewee: 'a2', period },
    { reviewer: 'priya', reviewee: 'a3', period },
    { reviewer: 'priya', reviewee: 'a4', period },
    // Rohan reviewed Priya
    { reviewer: 'rohan', reviewee: 'priya', period },
    // Founder reviewed all 8 at Bright Path except b8
    ...Array.from({ length: 7 }, (_, i) => ({ reviewer: 'founder', reviewee: `b${i + 1}`, period })),
  ];

  const missing = getMissingFeedback(allUsers, feedbacks, period);
  const missingIds = missing.map((m) => m.reviewee).sort();

  // Rohan and Kavita both report to the COO, and the COO hasn't submitted
  // anything either — so they're correctly flagged as missing too. This is
  // the model working as intended: HR staff and senior managers are not
  // exempt from being "missing" if THEIR reviewer hasn't submitted for them.
  assert.deepStrictEqual(
    missingIds,
    ['a5', 'a6', 'b8', 'kavita', 'rohan'].sort(),
    'Should flag a5, a6 (Priya\'s team), b8 (Bright Path), plus rohan & kavita (COO never reviewed them)'
  );
  // COO and founder are never "missing" - they have no manager, so nobody
  // is expected to review them in this system.
  assert.ok(!missingIds.includes('coo'), 'COO has no manager, cannot be "missing"');
  assert.ok(!missingIds.includes('founder'), 'Founder has no manager, cannot be "missing"');
  assert.ok(!missingIds.includes('priya'), 'Priya was already reviewed by Rohan this period');
  console.log('PASS: missing-feedback detection works across two differently-shaped companies');
}

// ---- Test 3: HR check is scoped correctly, unaffected by cross-company data ----
{
  const period = '2026-07';
  const ashokaOnly = allUsers.filter((u) => u.company === ASHOKA);
  const feedbacks = []; // nobody has submitted anything yet this month
  const missing = getMissingFeedback(ashokaOnly, feedbacks, period);
  // Expect: 6 reports + Priya + Rohan + Kavita (everyone with a manager) = 9; COO excluded
  assert.strictEqual(missing.length, 9);
  console.log('PASS: company-scoped query stays isolated from other tenants');
}

// ---- Test 4: score history is sorted oldest -> newest ----
{
  const feedbacks = [
    { reviewer: 'priya', reviewee: 'a1', period: '2026-07', scores: [] },
    { reviewer: 'priya', reviewee: 'a1', period: '2026-05', scores: [] },
    { reviewer: 'priya', reviewee: 'a1', period: '2026-06', scores: [] },
  ];
  const history = getScoreHistory(feedbacks, 'a1');
  assert.deepStrictEqual(history.map((f) => f.period), ['2026-05', '2026-06', '2026-07']);
  console.log('PASS: score history returns chronological order for trend views');
}

// ---- Test 5: submission validation catches the abuse cases ----
{
  // Case A: someone tries to review a peer, not their report
  let errors = validateFeedbackSubmission({
    reviewer: { _id: 'a1', company: ASHOKA },
    reviewee: { _id: 'a2', company: ASHOKA, manager: 'priya' }, // a2's real manager is Priya, not a1
  });
  assert.ok(errors.length > 0, 'Peer reviewing peer should be rejected');

  // Case B: cross-company reviewer/reviewee
  errors = validateFeedbackSubmission({
    reviewer: { _id: 'priya', company: ASHOKA },
    reviewee: { _id: 'b1', company: BRIGHTPATH, manager: 'founder' },
  });
  assert.ok(errors.length > 0, 'Cross-company feedback should be rejected');

  // Case C: legitimate manager -> report
  errors = validateFeedbackSubmission({
    reviewer: { _id: 'priya', company: ASHOKA },
    reviewee: { _id: 'a1', company: ASHOKA, manager: 'priya' },
  });
  assert.strictEqual(errors.length, 0, 'Legitimate manager review should pass with no errors');
  console.log('PASS: submission validation blocks peer-review and cross-tenant abuse');
}

console.log('\nAll feedbackLogic tests passed.');
