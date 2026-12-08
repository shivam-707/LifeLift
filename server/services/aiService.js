const GROQ_MODEL = 'llama-3.3-70b-versatile';
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

const MAX_RETRIES = 2;
const BASE_DELAY_MS = 2000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Sends a system + user prompt pair to Groq's chat completions endpoint
 * and returns the generated text response.
 */
const generateCompletion = async (systemPrompt, userMessage) => {
  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not configured in environment variables');
  }

  const requestBody = JSON.stringify({
    model: GROQ_MODEL,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userMessage },
    ],
    temperature: 0.7,
    max_tokens: 1024,
    stream: false,
  });

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    if (attempt > 0) {
      await sleep(BASE_DELAY_MS);
    }

    const response = await fetch(GROQ_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: requestBody,
    });

    if (response.ok) {
      const data = await response.json();
      const text = data?.choices?.[0]?.message?.content;

      if (!text) {
        const reason = data?.choices?.[0]?.finish_reason;
        throw new Error(`LLM returned empty content${reason ? ` (${reason})` : ''}`);
      }

      return text;
    }

    if (response.status === 429) {
      const errBody = await response.text();
      let retryAfterMsg = '';
      try {
        const parsed = JSON.parse(errBody);
        const retryAfter = parsed?.error?.message?.match(/try again in (\d+\.?\d*\s*\w+)/i)?.[1];
        if (retryAfter) retryAfterMsg = ` Please try again in ${retryAfter}.`;
      } catch {
        // Ignore malformed error payloads
      }

      const err = new Error(`Service is temporarily rate-limited.${retryAfterMsg}`);
      err.isRateLimit = true;
      err.statusCode = 429;
      throw err;
    }

    if (response.status === 503 || response.status === 502) {
      if (attempt < MAX_RETRIES - 1) continue;
      throw new Error('AI inference service temporarily unavailable. Please try again shortly.');
    }

    const errBody = await response.text();
    console.error('[aiService] Groq error:', response.status, errBody);
    throw new Error(`AI request failed with status ${response.status}`);
  }

  throw new Error('AI request failed after maximum retries');
};

module.exports = { generateCompletion };
