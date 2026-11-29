const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const { callJSON } = require('../services/llmService');
const { z } = require('zod');

callJSON({
  name: 'ping',
  system: 'Reply with ONE JSON object and nothing else.',
  user: 'Return {"ok": true}',
  schema: z.object({ ok: z.boolean() }),
})
  .then((r) => console.log('SUCCESS', r))
  .catch((e) => console.error('FAILED:', e.message));