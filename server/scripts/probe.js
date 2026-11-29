const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const key = process.env.LLM_API_KEY;

async function probe(label, url, opts) {
  try {
    const r = await fetch(url, opts);
    const t = await r.text();
    console.log(`${label}: status ${r.status} | ${t.slice(0, 160).replace(/\s+/g, ' ')}`);
  } catch (e) {
    console.log(`${label}: ERROR ${e.message}`);
  }
}

(async () => {
  // 1. Does the host return real JSON for the catalog?
  await probe('catalog', 'https://models.github.ai/catalog/models', {
    headers: { Authorization: `Bearer ${key}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
  });
  // 2. Chat on the current endpoint, with GitHub's headers
  await probe('chat-new', 'https://models.github.ai/inference/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: 'openai/gpt-4.1-mini', messages: [{ role: 'user', content: 'Say hi' }] }),
  });
  // 3. Older GitHub Models endpoint (model IDs have no publisher prefix). I can't confirm it's still live.
  await probe('chat-legacy', 'https://models.inference.ai.azure.com/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: 'gpt-4o-mini', messages: [{ role: 'user', content: 'Say hi' }] }),
  });
})();