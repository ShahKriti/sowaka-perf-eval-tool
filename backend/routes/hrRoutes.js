const express = require('express');
const User = require('../models/User');
const Feedback = require('../models/Feedback');
const { requireAuth, requireHR } = require('../middleware/auth');
const { getMissingFeedback } = require('../utils/feedbackLogic');

const router = express.Router();
router.use(requireAuth, requireHR);

// GET /api/hr/missing-feedback?period=YYYY-MM
// "Kavita wants to check who still hasn't submitted feedback for their team"
// Scoped to req.user.company automatically - HR at one client never sees
// another client's org data.
router.get('/missing-feedback', async (req, res) => {
  const { period } = req.query;
  if (!period) return res.status(400).json({ error: 'period (YYYY-MM) is required' });

  const companyUsers = await User.find({ company: req.user.company }).lean();
  const feedbacks = await Feedback.find({ company: req.user.company, period }).lean();

  const missing = getMissingFeedback(companyUsers, feedbacks, period);

  const userMap = new Map(companyUsers.map((u) => [String(u._id), u]));
  res.json(
    missing.map((m) => ({
      reviewer: { id: m.reviewer, name: userMap.get(String(m.reviewer))?.name },
      reviewee: { id: m.reviewee, name: userMap.get(String(m.reviewee))?.name },
    }))
  );
});

// GET /api/hr/overview?period=YYYY-MM
// Full picture for the month: every expected pair and its status - a
// superset view that the missing-feedback list is filtered from.
router.get('/overview', async (req, res) => {
  const { period } = req.query;
  if (!period) return res.status(400).json({ error: 'period (YYYY-MM) is required' });

  const companyUsers = await User.find({ company: req.user.company }).lean();
  const feedbacks = await Feedback.find({ company: req.user.company, period })
    .populate('scores.parameter', 'name')
    .lean();

  const feedbackByKey = new Map(feedbacks.map((f) => [`${f.reviewer}:${f.reviewee}`, f]));
  const userMap = new Map(companyUsers.map((u) => [String(u._id), u]));

  const rows = companyUsers
    .filter((u) => u.manager) // everyone expected to receive feedback
    .map((u) => {
      const key = `${u.manager}:${u._id}`;
      const fb = feedbackByKey.get(key);
      return {
        reviewee: u.name,
        reviewer: userMap.get(String(u.manager))?.name,
        submitted: Boolean(fb),
        submittedAt: fb?.submittedAt || null,
      };
    });

  res.json(rows);
});

module.exports = router;
