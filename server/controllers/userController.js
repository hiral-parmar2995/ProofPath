const User = require('../models/User');
const Roadmap = require('../models/Roadmap');
const { initMatrix } = require('../services/matrixService');

const notFound = (res) => res.status(404).json({ error: 'User not found' });

exports.createUser = async (req, res, next) => {
  try {
    if (req.account.userId) return res.status(409).json({ error: 'This account already has a profile' });
    const { targetRoleId, ...rest } = req.body;
    const user = await User.create({
      ...rest,
      targetRoleId: targetRoleId || null,
      goalStatus: targetRoleId ? 'chosen' : 'unsure',
    });
    if (targetRoleId) await initMatrix(user);
    req.account.userId = user._id;
    await req.account.save();
    res.status(201).json({ user });
  } catch (e) {
    next(e);
  }
};

exports.getUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).lean();
    if (!user) return notFound(res);
    res.json({ user });
  } catch (e) {
    next(e);
  }
};

// Student picks (or changes) their target role.
exports.setRole = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return notFound(res);

    const changed = user.targetRoleId !== req.body.roleId;
    user.targetRoleId = req.body.roleId;
    user.goalStatus = 'chosen';
    if (changed) {
      user.diagnosticCompletedAt = null; // new role means a new diagnostic
      await Roadmap.deleteOne({ userId: user._id });
    }
    await user.save();
    await initMatrix(user);
    res.json({ user });
  } catch (e) {
    next(e);
  }
};

// Implemented in Module 2 (needs the LLM service).
exports.recommend = (req, res) =>
  res.status(501).json({ error: 'Career recommendation is added in Module 2.' });