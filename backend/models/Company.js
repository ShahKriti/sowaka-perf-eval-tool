const mongoose = require('mongoose');

/**
 * Company is the tenant boundary.
 * Every User and every Feedback record belongs to exactly one Company.
 * Since it's one login page for many client companies, almost every
 * query in this app is implicitly scoped by company — we never want
 * Ashoka Textiles to see Bright Path's data by accident.
 */
const companySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Company', companySchema);
