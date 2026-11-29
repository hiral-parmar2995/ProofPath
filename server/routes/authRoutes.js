const { requireAuth, ownsUser } = require('../middleware/auth');
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const { validate } = require('../middleware/validate');
const Account = require('../models/Account');
const { sign } = require('../middleware/auth');

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });
const creds = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email').max(120),
  password: z.string().min(8, 'Use at least 8 characters').max(100),
});

router.post('/register', limiter, validate(creds), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const account = await Account.create({ email, passwordHash: await bcrypt.hash(password, 10) });
    res.status(201).json({ token: sign(account), userId: null });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ error: 'That email already has an account. Log in instead.' });
    next(e);
  }
});

router.post('/login', limiter, validate(creds), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const account = await Account.findOne({ email });
    const ok = account && (await bcrypt.compare(password, account.passwordHash));
    if (!ok) return res.status(401).json({ error: 'Wrong email or password' });
    res.json({ token: sign(account), userId: account.userId });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
