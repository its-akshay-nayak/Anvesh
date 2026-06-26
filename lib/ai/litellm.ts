/**
 * LiteLLM gateway helpers.
 * All chat + embedding traffic should route through LiteLLM in production.
 */

export function isLiteLLMConfigured(): boolean {
  // Opt-in only — stale LITELLM_BASE_URL on Vercel must not hijack HF/Groq direct.
  if (process.env.LITELLM_ENABLED !== '1') return false;
  if (process.env.LITELLM_DISABLED === '1') return false;

  const url = process.env.LITELLM_BASE_URL?.trim();
  if (!url) return false;
  // Ignore placeholder / local URLs — use HF/Groq direct instead
  if (/localhost|127\.0\.0\.1|your-|placeholder|example\.(com|org)/i.test(url)) {
    return false;
  }
  try {
    const parsed = new URL(url.replace(/\/v1\/?$/, ''));
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/** OpenAI-compatible base URL (always ends with /v1). */
export function getLiteLLMBaseURL(): string {
  const raw = process.env.LITELLM_BASE_URL?.trim().replace(/\/$/, '') ?? '';
  if (!raw) return '';
  return raw.endsWith('/v1') ? raw : `${raw}/v1`;
}

export function getLiteLLMApiKey(): string {
  return process.env.LITELLM_API_KEY?.trim() || 'no-key';
}

/** Returns null when LiteLLM is configured OR at least one direct provider key exists. */
export function getChatProviderConfigError(): string | null {
  if (isLiteLLMConfigured()) return null;
  if (process.env.GROQ_API_KEY?.trim()) return null;
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()) return null;
  if (process.env.OPENAI_API_KEY?.trim()) return null;
  if (process.env.XAI_API_KEY?.trim()) return null;
  if (process.env.ANTHROPIC_API_KEY?.trim()) return null;
  if (process.env.OPENROUTER_API_KEY?.trim()) return null;
  if (process.env.HF_API_KEY?.trim()) return null;
  if (process.env.TOGETHER_AI_API_KEY?.trim()) return null;

  return (
    'AI not configured. Set HF_API_KEY (free at huggingface.co), GROQ_API_KEY, or deploy LiteLLM (pnpm deploy:litellm).'
  );
}

export function getEmbeddingProviderConfigError(): string | null {
  if (isLiteLLMConfigured()) return null;
  if (process.env.HF_API_KEY?.trim()) return null;
  if (process.env.JINA_API_KEY?.trim()) return null;
  if (process.env.OPENAI_API_KEY?.trim()) return null;

  return (
    'Embeddings not configured. Deploy LiteLLM to Railway (pnpm deploy:litellm) with HF_API_KEY, ' +
    'or set HF_API_KEY directly.'
  );
}
