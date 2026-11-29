class AiUnavailableError extends Error {
  constructor(message) {
    super(message);
    this.name = 'AiUnavailableError';
    this.status = 503;
  }
}

async function postJSON(url, headers, body, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`LLM HTTP ${res.status}: ${text.slice(0, 300)}`);
    return JSON.parse(text);
  } finally {
    clearTimeout(timer);
  }
}

// One plain-text completion. The only place that knows about providers.
async function complete({ system, user }) {
  const key = process.env.LLM_API_KEY;
  const model = process.env.LLM_MODEL;
  if (!key || !model) throw new Error('LLM_API_KEY and LLM_MODEL must be set in .env');
  const timeout = Number(process.env.LLM_TIMEOUT_MS) || 45000;
  const provider = (process.env.LLM_PROVIDER || 'anthropic').toLowerCase();

  if (provider === 'anthropic') {
    const data = await postJSON(
      'https://api.anthropic.com/v1/messages',
      { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      { model, max_tokens: 2000, temperature: 0.2, system, messages: [{ role: 'user', content: user }] },
      timeout
    );
    return (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
  }

  // OpenAI-compatible (OpenAI, Groq, Gemini's compat endpoint, etc.)
  const base = (process.env.LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const body = {
    model,
    temperature: 0.2,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
  };
  if (process.env.LLM_JSON_MODE !== 'false') body.response_format = { type: 'json_object' };
  const data = await postJSON(`${base}/chat/completions`, { Authorization: `Bearer ${key}` }, body, timeout);
  return data.choices?.[0]?.message?.content || '';
}

function extractJSON(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error('No JSON object in model output');
  return JSON.parse(text.slice(start, end + 1));
}

/**
 * Calls the model, validates the JSON with a zod schema, retries once with the
 * validation error, then uses `fallback` if provided, else throws a 503.
 * Returns { data, source: 'ai' | 'fallback' }.
 */
async function callJSON({ name, system, user, schema, fallback }) {
  let lastErr = '';
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const prompt =
        attempt === 1
          ? user
          : `${user}\n\nYour previous reply was invalid (${lastErr}). Reply again with ONE valid JSON object that follows the schema exactly.`;
      const text = await complete({ system, user: prompt });
      const parsed = schema.safeParse(extractJSON(text));
      if (parsed.success) return { data: parsed.data, source: 'ai' };
      lastErr = parsed.error.issues
        .slice(0, 3)
        .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
        .join('; ');
    } catch (e) {
      lastErr = e.message;
    }
    console.warn(`[llm:${name}] attempt ${attempt} failed: ${lastErr}`);
  }
  if (fallback) return { data: await fallback(), source: 'fallback' };
  throw new AiUnavailableError(`AI step "${name}" failed after 2 attempts. Please retry.`);
}

module.exports = { callJSON, AiUnavailableError };