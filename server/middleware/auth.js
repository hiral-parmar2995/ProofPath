const jwt = require('jsonwebtoken');
const Account = require('../models/Account');

const secret = () => {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not set in .env');
  return process.env.JWT_SECRET;
};
const sign = (account) => jwt.sign({ aid: String(account._id) }, secret(), { expiresIn: '7d' });

async function requireAuth(req, res, next) {
  try {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'Please log in' });
    let payload;
    try {
      payload = jwt.verify(token, secret());
    } catch {
      return res.status(401).json({ error: 'Session expired. Please log in again.' });
    }
    const account = await Account.findById(payload.aid);
    if (!account) return res.status(401).json({ error: 'Please log in' });
    req.account = account;
    next();
  } catch (e) {
    next(e);
  }
}

// Use after requireAuth: the logged-in account may only touch its own profile.
const ownsUser = (param) => (req, res, next) => {
  if (!req.account.userId || String(req.account.userId) !== req.params[param]) {
    return res.status(403).json({ error: 'This is not your profile' });
  }
  next();
};

module.exports = { sign, requireAuth, ownsUser };