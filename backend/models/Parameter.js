const mongoose = require('mongoose');

/**
 * The 5 fixed parameters (ownership, communication, quality of work, etc.)
 * every manager scores every report on, every month.
 *
 * ASSUMPTION: the brief says "5 fixed parameters" for the product overall,
 * and all pilot companies "use the same app" — so I've modeled these as
 * ONE global, platform-wide list rather than per-company. If Sowaka later
 * wants different companies to customize their own parameter sets, this
 * would need a `company` field added here (easy extension, not a redesign).
 */
const parameterSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    description: { type: String, default: '' },
    order: { type: Number, required: true }, // fixed display order, 1-5
  },
  { timestamps: true }
);

module.exports = mongoose.model('Parameter', parameterSchema);
