/**
 * Pure, framework-agnostic logic for the two "hard" queries in this
 * assignment: hierarchy traversal and missing-feedback detection.
 *
 * These take plain arrays of plain objects (not Mongoose documents), so
 * they're trivial to unit test without a database, and so the actual
 * "intelligence" of the app isn't buried inside Express route handlers
 * where it's hard to test in isolation. Controllers just fetch data with
 * Mongoose and hand it to these functions.
 */

/**
 * Direct reports of a manager: everyone whose `manager` field equals
 * managerId. Works identically whether the manager has 1 report
 * (a small team) or 8 (Bright Path's founder) or 6 (Priya).
 */
function getDirectReports(users, managerId) {
  const idStr = String(managerId);
  return users.filter((u) => u.manager && String(u.manager) === idStr);
}

/**
 * HR's core question: "who still hasn't submitted feedback for their
 * team this month?"
 *
 * The set of EXPECTED feedback for a period is fully derivable from the
 * org structure: every user who has a manager (manager !== null) is
 * expected to receive exactly one Feedback doc from that manager for
 * that period. We don't need a separate "assignment" or "cycle" table —
 * the hierarchy itself defines what's expected.
 *
 * Anyone with manager === null (founder, COO) is excluded — nobody in
 * this system is responsible for reviewing them, so there's nothing to
 * be "missing."
 *
 * Returns the list of {reviewer, reviewee} pairs that are outstanding.
 */
function getMissingFeedback(users, feedbacks, period) {
  const submitted = new Set(
    feedbacks
      .filter((f) => f.period === period)
      .map((f) => `${f.reviewer}:${f.reviewee}`)
  );

  const missing = [];
  for (const user of users) {
    if (!user.manager) continue; // top of chain, nobody expected to review them
    const key = `${user.manager}:${user._id}`;
    if (!submitted.has(key)) {
      missing.push({ reviewer: user.manager, reviewee: user._id });
    }
  }
  return missing;
}

/**
 * Employee's own view: their scores over time, per parameter.
 * Returns feedback sorted oldest -> newest by period, so a frontend
 * can plot a trend line per parameter without re-sorting.
 */
function getScoreHistory(feedbacks, revieweeId) {
  return feedbacks
    .filter((f) => String(f.reviewee) === String(revieweeId))
    .sort((a, b) => a.period.localeCompare(b.period));
}

/**
 * Validates that a feedback submission is actually legitimate BEFORE it's
 * written — this is what stops the data model from being "correct on
 * paper" but abusable in practice (e.g. someone submitting feedback for
 * a colleague who isn't their report, or across companies).
 */
function validateFeedbackSubmission({ reviewer, reviewee }) {
  const errors = [];
  if (String(reviewer._id) === String(reviewee._id)) {
    errors.push('A user cannot submit feedback for themself.');
  }
  if (String(reviewer.company) !== String(reviewee.company)) {
    errors.push('Reviewer and reviewee must belong to the same company.');
  }
  if (!reviewee.manager || String(reviewee.manager) !== String(reviewer._id)) {
    errors.push('Only the direct manager on record may submit feedback for this person.');
  }
  return errors;
}

module.exports = {
  getDirectReports,
  getMissingFeedback,
  getScoreHistory,
  validateFeedbackSubmission,
};
