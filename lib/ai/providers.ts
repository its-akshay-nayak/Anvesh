/**
 * lib/ai/providers.ts
 *
 * Model resolution strategy:
 *
 *  ┌─────────────────────────────────────────────────────────────┐
 *  │  LITELLM_BASE_URL is set?                                   │
 *  │    YES → route ALL requests through LiteLLM proxy           │
 *  │    NO  → resolve directly to the configured provider SDK    │
 *  └─────────────────────────────────────────────────────────────┘
 *
 * LiteLLM (https://litellm.ai) is 100% open-source (MIT).
 * Self-host it for free on Railway / Render / Fly.io and configure
 * it with multiple free-tier backends + automatic fallbacks:
 *
 *   litellm --model groq/llama3-70b-8192 \
 *            --model huggingface/... \
 *            --model gemini/gemini-1.5-flash
 *
 * Because LiteLLM load-balances across all configured backends, you
 * can add multiple API keys from the same provider (e.g. 5 Groq free
 * accounts) and get 5× the free-tier throughput.
 */

import {
  customProvider,
  extractReasoningMiddleware,
  wrapLanguageModel,
} from 'ai';
import type { LanguageModel } from 'ai';
import type { ProviderGroup } from './models';
import { xai } from '@ai-sdk/xai';
import { openai, createOpenAI } from '@ai-sdk/openai';
import { groq } from '@ai-sdk/groq';
import { anthropic } from '@ai-sdk/anthropic';
import { google } from '@ai-sdk/google';
import { togetherai } from '@ai-sdk/togetherai';
import { isTestEnvironment } from '../constants';
import {
  artifactModel,
  chatModel,
  reasoningModel,
  titleModel,
} from './models.test';
import { chatModels } from './models';

// Re-export for convenience
export type { ProviderGroup };

/** LiteLLM client — used when LITELLM_BASE_URL is set. */
function getLiteLLMClient() {
  return createOpenAI({
    baseURL: process.env.LITELLM_BASE_URL,
    apiKey: process.env.LITELLM_API_KEY ?? 'no-key',
  });
}

export const myProvider = isTestEnvironment
  ? customProvider({
      languageModels: {
        'chat-model': chatModel,
        'chat-model-reasoning': reasoningModel,
        'title-model': titleModel,
        'artifact-model': artifactModel,
      },
    })
  : customProvider({
      languageModels: {
        'chat-model': xai('grok-2-vision-1212'),
        'chat-model-reasoning': wrapLanguageModel({
          model: xai('grok-3-mini-beta'),
          middleware: extractReasoningMiddleware({ tagName: 'think' }),
        }),
        'title-model': xai('grok-2-1212'),
        'artifact-model': xai('grok-2-1212'),
      },
      imageModels: {
        'small-model': xai.image('grok-2-image'),
      },
    });

/**
 * Resolve any model ID to a language model instance.
 *
 * When LITELLM_BASE_URL is set, ALL requests route through your
 * self-hosted LiteLLM proxy regardless of the provider field.
 * This gives you load-balancing, fallbacks, and cost tracking for free.
 *
 * Otherwise, resolves directly to the configured provider SDK.
 */
export function resolveLanguageModel(modelId: string): LanguageModel {
  // ── Route everything through LiteLLM if configured ────────────────────────
  if (process.env.LITELLM_BASE_URL) {
    const client = getLiteLLMClient();
    // LiteLLM uses the raw provider/model string you configure in config.yaml
    // The LITELLM_DEFAULT_MODEL env var sets the fallback model name.
    const litellmModelId =
      process.env.LITELLM_DEFAULT_MODEL ??
      chatModels.find((m) => m.id === modelId)?.modelId ??
      'groq/llama3-70b-8192';
    return client(litellmModelId);
  }

  // ── Direct provider resolution ────────────────────────────────────────────
  const definition = chatModels.find((m) => m.id === modelId);
  if (!definition) return _defaultFallback();

  const missingEnv = (definition.requiresEnv ?? []).filter((k) => !process.env[k]);
  if (missingEnv.length > 0) {
    console.warn(
      `[resolveLanguageModel] Missing env: ${missingEnv.join(', ')} for "${modelId}". Falling back.`,
    );
    return _defaultFallback();
  }

  const { provider, modelId: rawId } = definition;

  switch (provider) {
    case 'xai':
      return xai(rawId);
    case 'openai':
      return openai(rawId);
    case 'groq':
      return groq(rawId) as unknown as LanguageModel;
    case 'together':
      return togetherai(rawId) as unknown as LanguageModel;
    case 'openrouter': {
      const or = createOpenAI({
        baseURL: 'https://openrouter.ai/api/v1',
        apiKey: process.env.OPENROUTER_API_KEY,
        headers: {
          'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
          'X-Title': 'EduAI Platform',
        },
      });
      return or(rawId);
    }
    case 'anthropic':
      return anthropic(rawId) as unknown as LanguageModel;
    case 'google':
      return google(rawId) as unknown as LanguageModel;
    default:
      return _defaultFallback();
  }
}

/**
 * Fast, cheap model for background tasks:
 *  summarisation, tag generation, reranking, quiz, flashcards.
 *
 * Priority (all free-tier / self-hostable):
 *  1. LiteLLM proxy  (LITELLM_BASE_URL)             → configurable
 *  2. Groq           (GROQ_API_KEY)                 → llama3-8b, free
 *  3. Google Gemini  (GOOGLE_GENERATIVE_AI_API_KEY) → flash, free tier
 *  4. OpenAI         (OPENAI_API_KEY)               → gpt-4o-mini, paid
 */
export function resolveSmallModel(): LanguageModel {
  if (process.env.LITELLM_BASE_URL) {
    const client = getLiteLLMClient();
    const model = process.env.LITELLM_SMALL_MODEL ?? 'groq/llama3-8b-8192';
    return client(model);
  }
  if (process.env.GROQ_API_KEY) {
    return groq('llama3-8b-8192') as unknown as LanguageModel;
  }
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    return google('gemini-1.5-flash-latest') as unknown as LanguageModel;
  }
  if (process.env.OPENAI_API_KEY) {
    return openai('gpt-4o-mini');
  }
  return xai('grok-2-1212');
}

function _defaultFallback(): LanguageModel {
  if (process.env.GROQ_API_KEY) return groq('llama3-70b-8192') as unknown as LanguageModel;
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) return google('gemini-1.5-flash-latest') as unknown as LanguageModel;
  if (process.env.XAI_API_KEY) return xai('grok-2-vision-1212');
  if (process.env.OPENAI_API_KEY) return openai('gpt-4o-mini');
  throw new Error('[EduAI] No chat model provider configured. Set GROQ_API_KEY, LITELLM_BASE_URL, or another provider key.');
}
