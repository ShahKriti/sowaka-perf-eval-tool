const express = require('express');
const Parameter = require('../models/Parameter');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// GET /api/parameters - the 5 fixed evaluation parameters, in display order
router.get('/', requireAuth, async (req, res) => {
  const parameters = await Parameter.find().sort({ order: 1 });
  res.json(parameters);
});

module.exports = router;
