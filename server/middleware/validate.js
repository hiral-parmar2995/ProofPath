const mongoose = require('mongoose');

const validate = (schema, where = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[where]);
  if (!result.success) {
    return res.status(400).json({
      error: 'Invalid input',
      details: result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }
  req[where] = result.data;
  next();
};

const validateObjectId = (param) => (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params[param])) {
    return res.status(400).json({ error: `Invalid ${param}` });
  }
  next();
};

module.exports = { validate, validateObjectId };