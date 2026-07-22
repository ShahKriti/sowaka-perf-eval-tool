const mongoose = require('mongoose');
const { Schema } = mongoose;

/**
 * One Feedback document = one manager's evaluation of one report,
 * for one calendar month, across all 5 parameters.
 *
 * Why embed scores as an array inside Feedback rather than one document
 * per (reviewer, reviewee, parameter, month)?
 *  - A manager always submits all 5 parameters together, in one sitting,
 *    as one "feedback session" — that's the real-world unit of work, so
 *    it should be the unit of storage too (atomic write, no half-submitted
 *    states to reason about).
 *  - Employees view "my scores over time, per parameter" by reading a
 *    handful of Feedback docs (one per month) and pulling scores[] out —
 *    cheap and simple, no joins.
 *
 * `period` is a plain "YYYY-MM" string rather than a Date. Feedback is
 * inherently monthly/bucketed, never tied to a specific day, and
 * string-matching/sorting "2026-07" is simpler and less error-prone than
 * doing month-boundary math on Date objects every time we ask
 * "did X submit feedback for July yet?"
 *
 * `reviewer` is stored on the document even though it's technically
 * derivable from `reviewee.manager` at write time — because managers can
 * change over time (Priya could get a new manager next quarter), and
 * historical feedback must stay attributed to whoever actually gave it
 * that month, not whoever the reviewee's manager happens to be *now*.
 * (See README "Assumptions" for the limitation this implies.)
 */
const scoreEntrySchema = new Schema(
  {
    parameter: { type: Schema.Types.ObjectId, ref: 'Parameter', required: true },
    score: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const feedbackSchema = new Schema(
  {
    company: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
    reviewer: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    reviewee: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    period: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ }, // "YYYY-MM"
    scores: {
      type: [scoreEntrySchema],
      validate: {
        validator: (arr) => arr.length === 5,
        message: 'Feedback must include a score for all 5 parameters.',
      },
    },
    submittedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// A manager can submit feedback for a given report exactly once per month.
// Re-submitting should be an UPDATE, not a second document.
feedbackSchema.index({ reviewer: 1, reviewee: 1, period: 1 }, { unique: true });

// "Show me all feedback this person has received, across months" — the
// employee's own history view.
feedbackSchema.index({ reviewee: 1, period: 1 });

// "Show me everything for this company this month" — HR's overview.
feedbackSchema.index({ company: 1, period: 1 });

module.exports = mongoose.model('Feedback', feedbackSchema);
