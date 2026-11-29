const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');

const app = express();
const origins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim());

app.use(cors({ origin: origins }));
app.use(express.json({ limit: '200kb' }));

app.get('/api/health', (req, res) => res.json({ ok: true, time: new Date().toISOString() }));
app.use('/api/catalog', require('./routes/catalogRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/assess', require('./routes/assessRoutes'));
app.use('/api/dashboard', require('./routes/dashboardRoutes'));
app.use('/api/proof', require('./routes/proofRoutes'));
app.use('/api/interview', require('./routes/interviewRoutes'));
app.use('/api/blueprints', require('./routes/blueprintRoutes'));
app.use('/api/auth', require('./routes/authRoutes'));

app.use((req, res) => res.status(404).json({ error: 'Not found' }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Server error' });
});

const port = process.env.PORT || 5000;
connectDB(process.env.MONGODB_URI)
  .then(() => require('./services/blueprintService').loadAll())
  .then(() => app.listen(port, () => console.log(`ProofPath API listening on :${port}`)))
  .catch((e) => {
    console.error(e.message);
    process.exit(1);
  });