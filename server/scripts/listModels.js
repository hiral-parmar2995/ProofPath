
const path = require('path');
require('dotenv').config({
  path: path.resolve(__dirname, '../../.env')
});

async function main() {
  const key = process.env.LLM_API_KEY;

  if (!key) {
    console.log('Hugging Face token not found.');
    return;
  }

  const response = await fetch(
    'https://router.huggingface.co/v1/models',
    { headers: { Authorization: `Bearer ${key}` } }
  );

  if (!response.ok) {
    console.log('API error:', response.status, await response.text());
    return;
  }

  const result = await response.json();
  const models = result.data || [];

  const matches = models.filter(m =>
    /qwen|llama|deepseek|mistral|gemma/i.test(m.id)
  );

  console.log('\nAVAILABLE MODELS:\n');

  for (const model of matches) {
    const providers = (model.providers || [])
      .filter(p => p.status === 'live')
      .map(p => p.provider)
      .join(', ');

    console.log(`${model.id} | Providers: ${providers || 'See model details'}`);
  }

  console.log(`\nTotal matching models: ${matches.length}`);
}

main().catch(console.error);
