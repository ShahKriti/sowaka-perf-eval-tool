const express = require('express');
const User = require('../models/User');
const { encodeToken } = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/login  { email }
router.post('/login', async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'email is required' });

  const user = await User.findOne({ email: email.toLowerCase().trim() }).populate('company', 'name');
  if (!user) return res.status(404).json({ error: 'No account found for that email.' });

  res.json({
    token: encodeToken(user._id),
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      company: user.company,
      manager: user.manager,
      isHR: user.isHR,
    },
  });
});

module.exports = router;
