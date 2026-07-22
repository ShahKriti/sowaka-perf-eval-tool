const express = require('express');
const User = require('../models/User');
const Parameter = require('../models/Parameter');
const Feedback = require('../models/Feedback');
const { requireAuth } = require('../middleware/auth');
const {
  getDirectReports,
  getScoreHistory,
  validateFeedbackSubmission,
} = require('../utils/feedbackLogic');

const router = express.Router();
router.use(requireAuth);

// GET /api/feedback/my-team?period=YYYY-MM
// "Employee App - giving feedback": my direct reports, and whether I've
// already submitted for each of them this period.
router.get('/my-team', async (req, res) => {
  const { period } = req.query;
  if (!period) return res.status(400).json({ error: 'period (YYYY-MM) is required' });

  const companyUsers = await User.find({ company: req.user.company }).lean();
  const myReports = getDirectReports(companyUsers, req.user._id);

  const existing = await Feedback.find({ reviewer: req.user._id, period }).lean();
  const submittedSet = new Set(existing.map((f) => String(f.reviewee)));

  res.json(
    myReports.map((r) => ({
      id: r._id,
      name: r.name,
      email: r.email,
      submitted: submittedSet.has(String(r._id)),
    }))
  );
});

// GET /api/feedback/received
// "Employee App - tracking feedback": my own scores over time, per parameter.
router.get('/received', async (req, res) => {
  const feedbacks = await Feedback.find({ reviewee: req.user._id })
    .populate('scores.parameter', 'name order')
    .populate('reviewer', 'name')
    .lean();

  const history = getScoreHistory(feedbacks, req.user._id);

  res.json(
    history.map((f) => ({
      period: f.period,
      reviewer: f.reviewer.name,
      scores: f.scores
        .slice()
        .sort((a, b) => a.parameter.order - b.parameter.order)
        .map((s) => ({ parameter: s.parameter.name, score: s.score, comment: s.comment })),
    }))
  );
});

// POST /api/feedback
// "Employee App - giving feedback": submit (or update) this month's
// feedback for one direct report, across all 5 parameters.
router.post('/', async (req, res) => {
  const { revieweeId, period, scores } = req.body;
  if (!revieweeId || !period || !Array.isArray(scores)) {
    return res.status(400).json({ error: 'revieweeId, period, and scores[] are required' });
  }

  const reviewee = await User.findById(revieweeId);
  if (!reviewee) return res.status(404).json({ error: 'Reviewee not found.' });

  const errors = validateFeedbackSubmission({ reviewer: req.user, reviewee });
  if (errors.length) return res.status(403).json({ errors });

  const parameters = await Parameter.find();
  if (scores.length !== parameters.length) {
    return res.status(400).json({ error: `Exactly ${parameters.length} parameter scores are required.` });
  }
  const validParamIds = new Set(parameters.map((p) => String(p._id)));
  for (const s of scores) {
    if (!validParamIds.has(String(s.parameterId))) {
      return res.status(400).json({ error: `Unknown parameter: ${s.parameterId}` });
    }
    if (!s.comment || !s.comment.trim()) {
      return res.status(400).json({ error: 'Every score requires a comment explaining it.' });
    }
  }

  const doc = await Feedback.findOneAndUpdate(
    { reviewer: req.user._id, reviewee: reviewee._id, period },
    {
      company: req.user.company,
      reviewer: req.user._id,
      reviewee: reviewee._id,
      period,
      scores: scores.map((s) => ({ parameter: s.parameterId, score: s.score, comment: s.comment })),
      submittedAt: new Date(),
    },
    { upsert: true, new: true, runValidators: true }
  );

  res.status(201).json(doc);
});

module.exports = router;
