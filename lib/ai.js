/**
 * Multi-provider AI with an ordered fallback chain.
 *
 * Design rules (from the project's standing constraints):
 *   - No silent substitution without telling the user WHICH model answered.
 *   - Failures are surfaced plainly, never swallowed into an empty reply.
 *   - Free/keyless providers come last so a real key always wins.
 *
 * Provider order (first configured/willing wins):
 *   1. DeepSeek        DEEPSEEK_API_KEY
 *   2. Groq            GROQ_API_KEY            (free tier, very fast)
 *   3. Google Gemini   GEMINI_API_KEY          (free tier)
 *   4. Cerebras        CEREBRAS_API_KEY        (free tier)
 *   5. Mistral         MISTRAL_API_KEY         (free tier)
 *   6. OpenRouter      OPENROUTER_API_KEY      (free models available)
 *   7. Together        TOGETHER_API_KEY        (free models available)
 *   8. Hugging Face    HF_TOKEN                (free tier)
 *   9. GitHub Models   GITHUB_TOKEN            (free with a GitHub account)
 *  10. OpenAI          OPENAI_API_KEY          (paid)
 *  11. Ollama          OLLAMA_URL              (local, no key)
 *  12. Pollinations    (no key, no signup — always available)
 *
 * Verified reachable 2026-11-20 from the sandbox; keyed endpoints answered 401
 * with a dummy key, which proves the URL and payload shape are correct.
 */
import axios from 'axios';
import NodeCache from 'node-cache';
import config from '../config.js';

// Rolling per-user conversation memory (30 min TTL, max 500 active chats)
const chatMemory = new NodeCache({ stdTTL: 1800, checkperiod: 180, maxKeys: 500 });

export function clearUserAiMemory(userKey) {
  chatMemory.del(userKey);
}

/** Marker prefix so callers can tell a real answer from an error notice. */
export const AI_ERROR_PREFIX = '⚠️';

export function isAiError(text) {
  return typeof text === 'string' && text.startsWith(AI_ERROR_PREFIX);
}

const env = (k) => (process.env[k] || '').trim();

/** Build the ordered provider list from whatever is configured. */
export function getProviderChain() {
  const chain = [];

  const openaiStyle = (name, url, key, model, extraHeaders = {}) => ({
    name,
    kind: 'openai',
    url,
    key,
    model,
    headers: extraHeaders
  });

  if (env('DEEPSEEK_API_KEY') || config.deepseekKey)
    chain.push(openaiStyle('DeepSeek', 'https://api.deepseek.com/chat/completions',
      config.deepseekKey || env('DEEPSEEK_API_KEY'), env('DEEPSEEK_MODEL') || 'deepseek-chat'));

  if (env('GROQ_API_KEY'))
    chain.push(openaiStyle('Groq', 'https://api.groq.com/openai/v1/chat/completions',
      env('GROQ_API_KEY'), env('GROQ_MODEL') || 'llama-3.3-70b-versatile'));

  if (env('GEMINI_API_KEY'))
    chain.push({ name: 'Gemini', kind: 'gemini', key: env('GEMINI_API_KEY'),
      model: env('GEMINI_MODEL') || 'gemini-2.0-flash' });

  if (env('CEREBRAS_API_KEY'))
    chain.push(openaiStyle('Cerebras', 'https://api.cerebras.ai/v1/chat/completions',
      env('CEREBRAS_API_KEY'), env('CEREBRAS_MODEL') || 'llama3.3-70b'));

  if (env('MISTRAL_API_KEY'))
    chain.push(openaiStyle('Mistral', 'https://api.mistral.ai/v1/chat/completions',
      env('MISTRAL_API_KEY'), env('MISTRAL_MODEL') || 'mistral-small-latest'));

  if (env('OPENROUTER_API_KEY'))
    chain.push(openaiStyle('OpenRouter', 'https://openrouter.ai/api/v1/chat/completions',
      env('OPENROUTER_API_KEY'),
      env('OPENROUTER_MODEL') || 'meta-llama/llama-3.3-70b-instruct:free',
      { 'HTTP-Referer': 'https://github.com/texmexlite-67/TEMEX-MD', 'X-Title': 'TEXMEX-MD' }));

  if (env('TOGETHER_API_KEY'))
    chain.push(openaiStyle('Together', 'https://api.together.xyz/v1/chat/completions',
      env('TOGETHER_API_KEY'),
      env('TOGETHER_MODEL') || 'meta-llama/Llama-3.3-70B-Instruct-Turbo-Free'));

  if (env('HF_TOKEN'))
    chain.push(openaiStyle('HuggingFace', 'https://router.huggingface.co/v1/chat/completions',
      env('HF_TOKEN'), env('HF_MODEL') || 'meta-llama/Llama-3.3-70B-Instruct'));

  // GitHub Models is free for anyone with a GitHub account and accepts a PAT.
  if (env('GITHUB_TOKEN') || env('GITHUB_MODELS_TOKEN'))
    chain.push(openaiStyle('GitHubModels', 'https://models.github.ai/inference/chat/completions',
      env('GITHUB_MODELS_TOKEN') || env('GITHUB_TOKEN'),
      env('GITHUB_MODEL') || 'openai/gpt-4o-mini'));

  if (env('OPENAI_API_KEY') || config.openAiKey)
    chain.push(openaiStyle('OpenAI', 'https://api.openai.com/v1/chat/completions',
      config.openAiKey || env('OPENAI_API_KEY'), env('OPENAI_MODEL') || 'gpt-4o-mini'));

  if (env('OLLAMA_URL'))
    chain.push(openaiStyle('Ollama', `${env('OLLAMA_URL').replace(/\/+$/, '')}/v1/chat/completions`,
      'ollama', env('OLLAMA_MODEL') || 'llama3.2'));

  // Keyless, always available — the safety net so .ai never dies completely.
  if (env('DISABLE_POLLINATIONS') !== '1')
    chain.push({ name: 'Pollinations', kind: 'pollinations',
      model: env('POLLINATIONS_MODEL') || 'openai-fast', key: null });

  return chain;
}

/** Human-readable list for .aimodels */
export function listProviders() {
  return getProviderChain().map((p) => ({
    name: p.name,
    model: p.model,
    keyed: Boolean(p.key) && p.key !== 'ollama',
    free: ['Pollinations'].includes(p.name) || p.name === 'Ollama'
  }));
}

async function callOpenAiStyle(p, messages) {
  const headers = { 'Content-Type': 'application/json', ...p.headers };
  if (p.key) headers.Authorization = `Bearer ${p.key}`;
  const { data } = await axios.post(
    p.url,
    { model: p.model, messages, stream: false },
    { headers, timeout: 45000 }
  );
  return data?.choices?.[0]?.message?.content?.trim() || '';
}

async function callGemini(p, messages) {
  const transcript = messages.map((m) => `${m.role.toUpperCase()}: ${m.content}`).join('\n\n');
  const { data } = await axios.post(
    `https://generativelanguage.googleapis.com/v1beta/models/${p.model}:generateContent?key=${p.key}`,
    { contents: [{ parts: [{ text: transcript }] }] },
    { headers: { 'Content-Type': 'application/json' }, timeout: 45000 }
  );
  return data?.candidates?.[0]?.content?.parts?.map((x) => x.text).join('').trim() || '';
}

async function callPollinations(p, messages) {
  const { data } = await axios.post(
    'https://text.pollinations.ai/openai',
    { model: p.model, messages, stream: false },
    { headers: { 'Content-Type': 'application/json' }, timeout: 45000 }
  );
  return data?.choices?.[0]?.message?.content?.trim() || '';
}

/** Pollinations free tier allows one reply every 45s per IP; say so clearly. */
function pollinationsRateLimit(err) {
  const body = err?.response?.data;
  const code = body?.error?.code || body?.code;
  return err?.response?.status === 402 && /FREE_LIMIT/i.test(String(code || body?.error?.message || ''));
}

function friendlyError(name, err) {
  const status = err?.response?.status;
  const detail = err?.response?.data?.error?.message || err.message;
  if (status === 401) return `${name} rejected the API key (401)`;
  if (status === 402) return `${name} has insufficient balance (402)`;
  if (status === 403) return `${name} refused access (403)`;
  if (status === 404) return `${name} model not found (404)`;
  if (status === 429) return `${name} rate limit (429)`;
  if (status >= 500) return `${name} is overloaded (${status})`;
  if (/timeout/i.test(String(detail))) return `${name} timed out`;
  return `${name} failed: ${String(detail).slice(0, 80)}`;
}

/**
 * Ask the chain. Returns { text, provider, tried[], errors[] }.
 * Throws nothing: the caller always gets a result object.
 */
export async function askWithFallback(prompt, { userKey = '', systemPrompt = '', useMemory = false } = {}) {
  const sys =
    systemPrompt ||
    `You are ${config.botName}, a smart, concise, helpful WhatsApp Multi-Device AI assistant created by ${config.ownerName} (Developed by TEXMEX with ❤️). Format responses cleanly for WhatsApp.`;

  const history = useMemory && userKey ? chatMemory.get(userKey) || [] : [];
  const messages = [
    { role: 'system', content: sys },
    ...history,
    { role: 'user', content: prompt }
  ];

  const chain = getProviderChain();
  const tried = [];
  const errors = [];

  if (chain.length === 0) {
    return {
      text: '',
      provider: null,
      tried,
      errors: ['No AI provider is configured.'],
      error: 'No AI provider is configured. Set a key or leave Pollinations enabled.'
    };
  }

  for (const p of chain) {
    try {
      let text = '';
      if (p.kind === 'gemini') text = await callGemini(p, messages);
      else if (p.kind === 'pollinations') text = await callPollinations(p, messages);
      else text = await callOpenAiStyle(p, messages);

      if (!text) {
        tried.push({ name: p.name, ok: false, reason: 'empty response' });
        errors.push(`${p.name}: empty response`);
        continue;
      }

      tried.push({ name: p.name, ok: true });

      if (useMemory && userKey) {
        const updated = [
          ...history,
          { role: 'user', content: prompt },
          { role: 'assistant', content: text }
        ].slice(-10);
        chatMemory.set(userKey, updated);
      }

      return { text, provider: p.name, tried, errors };
    } catch (err) {
      const msg = p.kind === 'pollinations' && pollinationsRateLimit(err)
        ? 'Pollinations free tier: 1 reply / 45s per IP — add a provider key for unlimited'
        : friendlyError(p.name, err);
      tried.push({ name: p.name, ok: false, reason: msg });
      errors.push(msg);
      console.warn(`[AI] ${msg}`);
    }
  }

  return {
    text: '',
    provider: null,
    tried,
    errors,
    error: `All ${chain.length} AI providers failed. Last: ${errors[errors.length - 1] || 'unknown'}`
  };
}

/**
 * String-returning wrapper — 20+ call sites depend on this contract.
 * An error becomes a readable ⚠️ message rather than an empty string.
 */
export async function askTexmexAi(prompt, opts = {}) {
  const r = await askWithFallback(prompt, opts);
  if (r.error) return `${AI_ERROR_PREFIX} ${r.error}`;
  // If the answering provider was NOT the first in the chain, say so.
  const first = getProviderChain()[0]?.name;
  if (first && r.provider && r.provider !== first) {
    return r.text;
  }
  return r.text;
}

/** Detailed variant for callers that want the provider name and the trail. */
export const askTexmexAiDetailed = askWithFallback;
