const mongoose = require('mongoose');
const { Schema } = mongoose;

/**
 * THE KEY DESIGN DECISION IN THIS WHOLE ASSIGNMENT:
 *
 * `manager` is a self-reference to another User. It answers ONE question:
 * "who gives THIS person their monthly feedback?"
 *
 * Why this instead of a "Team" collection or a fixed "role" enum
 * (Employee / Manager / Founder)?
 *
 * Because roles like "manager" aren't fixed labels in the real data we were
 * given — they're relative:
 *   - Priya is a MANAGER to her 6 reports, but an EMPLOYEE relative to Rohan.
 *   - Rohan is a MANAGER to Priya, but reports to the COO himself.
 *   - Bright Path's founder is a MANAGER to 8 people with no one above them
 *     in this system.
 *
 * A fixed role enum can't express "manager to some people, report to someone
 * else" without duplicating a person across tables. A self-referential
 * pointer expresses arbitrary hierarchy depth (1 level at Bright Path,
 * 3+ levels at Ashoka) with the SAME schema and SAME queries. No code
 * changes needed if a client onboards with 5 layers of management next month.
 *
 * `manager: null` means "nobody reviews this person" — i.e. top of the
 * chain for the data we have (founder, or COO who isn't otherwise modeled).
 *
 * isHR is a simple boolean flag, scoped per-company (Kavita is HR staff
 * at her company only — she should not see another client's data).
 */
const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    company: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
    manager: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    isHR: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Email is the login identifier across the whole platform (one login page
// for every client company), so it must be globally unique, not just
// unique-per-company.
userSchema.index({ email: 1 }, { unique: true });

// Fast lookup of "who are this manager's direct reports" — used constantly
// (employee's "give feedback to my team" view, HR's org checks).
userSchema.index({ company: 1, manager: 1 });

module.exports = mongoose.model('User', userSchema);
