const User = require('../models/User');

/**
 * ASSUMPTION: auth is intentionally minimal for this take-home. The brief
 * says "one login page, different companies" and focuses on the data
 * model, not security — so login is just "look up by email, hand back an
 * opaque token that is the user's id, base64-encoded." No passwords,
 * no JWT library (also: no network access in my sandbox to install one).
 * In a real build this would be replaced with proper password hashing +
 * signed JWTs (or a session store), but the User/Company/Feedback schema
 * underneath would not need to change.
 */
function encodeToken(userId) {
  return Buffer.from(String(userId)).toString('base64');
}

function decodeToken(token) {
  try {
    return Buffer.from(token, 'base64').toString('utf8');
  } catch {
    return null;
  }
}

async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Missing Authorization header.' });

  const userId = decodeToken(token);
  if (!userId) return res.status(401).json({ error: 'Invalid token.' });

  const user = await User.findById(userId);
  if (!user) return res.status(401).json({ error: 'User not found.' });

  req.user = user; // full Mongoose doc: company, manager, isHR all available downstream
  next();
}

function requireHR(req, res, next) {
  if (!req.user || !req.user.isHR) {
    return res.status(403).json({ error: 'HR access only.' });
  }
  next();
}

module.exports = { encodeToken, decodeToken, requireAuth, requireHR };
