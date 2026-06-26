/**
 * lib/ai/providers.ts
 *
 * 100% open-source / free-tier model resolution.
 *
 *  ┌──────────────────────────────────────────────────────────────────┐
 *  │  LITELLM_BASE_URL is set?                                        │
 *  │    YES → route ALL requests through self-hosted LiteLLM proxy    │
 *  │    NO  → resolve directly to the configured provider SDK         │
 *  └──────────────────────────────────────────────────────────────────┘
 *
 *  Chat priority (no LITELLM_BASE_URL):
 *    1. OpenRouter  (OPENROUTER_API_KEY)  — free ":free" open-source models
 *    2. HuggingFace (HF_API_KEY)          — free Inference Providers router
 *    3. Groq        (GROQ_API_KEY)        — fastest open-weight inference
 *    4. Gemini      (GOOGLE_GENERATIVE_AI_API_KEY) — free-tier fallback
 *
 *  No paid closed-source APIs.
 */

import {
  customProvider,
  extractReasoningMiddleware,
  wrapLanguageModel,
} from 'ai';
import type { LanguageModel } from 'ai';
import type { ProviderGroup } from './models';
import { createOpenAI } from '@ai-sdk/openai';
import { groq } from '@ai-sdk/groq';
import { google } from '@ai-sdk/google';
import { isTestEnvironment } from '../constants';
import { adaptModel } from './compat';
import {
  artifactModel,
  chatModel,
  reasoningModel,
  titleModel,
} from './models.test';
import { chatModels } from './models';
import { isLiteLLMConfigured, getLiteLLMBaseURL, getLiteLLMApiKey } from './litellm';
import {
  HF_SMALL_CHAT_MODEL,
  isHuggingFaceChatConfigured,
  resolveHuggingFaceChatModel,
} from './huggingface';

export type { ProviderGroup };

// ─── Provider clients ─────────────────────────────────────────────────────────

/** LiteLLM self-hosted proxy */
function getLiteLLMClient() {
  return createOpenAI({
    baseURL: getLiteLLMBaseURL(),
    apiKey: getLiteLLMApiKey(),
  });
}

/**
 * OpenRouter — one free API key, 400+ models.
 * Free open-source models use the ":free" suffix (e.g. "meta-llama/llama-4-maverick:free").
 * Rate limit: 20 req/min, 200 req/day per model.
 * Sign up free: https://openrouter.ai/
 */
function getOpenRouterClient() {
  return createOpenAI({
    baseURL: 'https://openrouter.ai/api/v1',
    apiKey: process.env.OPENROUTER_API_KEY ?? '',
    headers: {
      'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL ?? 'https://anveshai.app',
      'X-Title': 'AnveshAI',
    },
  });
}

// ─── Default provider (myProvider) ────────────────────────────────────────────

/**
 * Provider used by artifact generation (code, sheet, text) and the title model.
 * Prefers OpenRouter Llama 4 Maverick → falls back to Groq if no key.
 */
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
        // Llama 4 Maverick:free — Meta's flagship MoE, best free model on OpenRouter
        'chat-model': _buildDefaultModel(),
        // DeepSeek R1:free via OpenRouter (full R1, not the distilled version)
        'chat-model-reasoning': _buildReasoningModel(),
        // Fast title generation — GPT-OSS 20B (1000 tok/s) or Llama 4 Scout
        'title-model': _buildFastModel(),
        // Best quality for artifact generation
        'artifact-model': _buildDefaultModel(),
      },
    });

function _buildDefaultModel(): LanguageModel {
  if (process.env.OPENROUTER_API_KEY) {
    return adaptModel(getOpenRouterClient()('meta-llama/llama-4-maverick:free')) as unknown as LanguageModel;
  }
  if (isHuggingFaceChatConfigured()) {
    return resolveHuggingFaceChatModel('meta-llama/Llama-3.3-70B-Instruct');
  }
  if (process.env.GROQ_API_KEY) {
    return adaptModel(groq('openai/gpt-oss-120b')) as unknown as LanguageModel;
  }
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    return adaptModel(google('gemini-2.5-flash')) as unknown as LanguageModel;
  }
  return adaptModel(groq('llama-3.3-70b-versatile')) as unknown as LanguageModel;
}

function _buildReasoningModel(): LanguageModel {
  if (process.env.OPENROUTER_API_KEY) {
    return wrapLanguageModel({
      model: adaptModel(getOpenRouterClient()('deepseek/deepseek-r1:free')) as unknown as LanguageModel,
      middleware: extractReasoningMiddleware({ tagName: 'think' }),
    });
  }
  if (process.env.GROQ_API_KEY) {
    return wrapLanguageModel({
      model: adaptModel(groq('deepseek-r1-distill-llama-70b')) as unknown as LanguageModel,
      middleware: extractReasoningMiddleware({ tagName: 'think' }),
    });
  }
  return _buildDefaultModel();
}

function _buildFastModel(): LanguageModel {
  if (isHuggingFaceChatConfigured()) {
    return resolveHuggingFaceChatModel(HF_SMALL_CHAT_MODEL);
  }
  if (process.env.GROQ_API_KEY) {
    return adaptModel(groq('openai/gpt-oss-20b')) as unknown as LanguageModel;
  }
  if (process.env.OPENROUTER_API_KEY) {
    return adaptModel(getOpenRouterClient()('meta-llama/llama-4-scout:free')) as unknown as LanguageModel;
  }
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    return adaptModel(google('gemini-2.5-flash-lite')) as unknown as LanguageModel;
  }
  return _buildDefaultModel();
}

// ─── Dynamic model resolution ─────────────────────────────────────────────────

/**
 * Resolve any chatbot model ID to a LanguageModel instance.
 *
 * When LITELLM_BASE_URL is set, ALL requests route through the
 * self-hosted LiteLLM proxy regardless of the provider field.
 */
export function resolveLanguageModel(modelId: string): LanguageModel {
  // ── Route everything through LiteLLM if configured ─────────────────────
  if (isLiteLLMConfigured()) {
    const client = getLiteLLMClient();
    const litellmModelId =
      process.env.LITELLM_DEFAULT_MODEL ??
      chatModels.find((m) => m.id === modelId)?.modelId ??
      'meta-llama/llama-4-maverick:free';
    return client(litellmModelId);
  }

  // ── Direct provider resolution ──────────────────────────────────────────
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
    case 'openrouter':
      return adaptModel(getOpenRouterClient()(rawId)) as unknown as LanguageModel;

    case 'groq':
      if (rawId === 'deepseek-r1-distill-llama-70b') {
        return wrapLanguageModel({
          model: adaptModel(groq(rawId)) as unknown as LanguageModel,
          middleware: extractReasoningMiddleware({ tagName: 'think' }),
        });
      }
      return adaptModel(groq(rawId)) as unknown as LanguageModel;

    case 'google':
      return adaptModel(google(rawId)) as unknown as LanguageModel;

    case 'huggingface':
      return resolveHuggingFaceChatModel(rawId);

    default:
      return _defaultFallback();
  }
}

/**
 * Fast, cheap model for background tasks:
 * summarisation, tag generation, reranking, quiz, flashcards.
 *
 * Priority:
 *  1. LiteLLM proxy  (LITELLM_BASE_URL)            → configurable
 *  2. Groq           (GROQ_API_KEY)                 → gpt-oss-20b, 1000 tok/s
 *  3. HuggingFace    (HF_API_KEY)                  → Llama 3.1 8B (free)
 *  4. OpenRouter     (OPENROUTER_API_KEY)            → llama-4-scout:free
 *  5. Google Gemini  (GOOGLE_GENERATIVE_AI_API_KEY)  → 2.5 flash-lite, free
 */
export function resolveSmallModel(): LanguageModel {
  if (isLiteLLMConfigured()) {
    const client = getLiteLLMClient();
    const model = process.env.LITELLM_SMALL_MODEL ?? HF_SMALL_CHAT_MODEL;
    return adaptModel(client(model)) as unknown as LanguageModel;
  }
  if (process.env.GROQ_API_KEY) {
    return adaptModel(groq('openai/gpt-oss-20b')) as unknown as LanguageModel;
  }
  if (isHuggingFaceChatConfigured()) {
    return resolveHuggingFaceChatModel(HF_SMALL_CHAT_MODEL);
  }
  if (process.env.OPENROUTER_API_KEY) {
    return adaptModel(getOpenRouterClient()('meta-llama/llama-4-scout:free')) as unknown as LanguageModel;
  }
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    return adaptModel(google('gemini-2.5-flash-lite')) as unknown as LanguageModel;
  }
  return _defaultFallback();
}

function _defaultFallback(): LanguageModel {
  if (process.env.OPENROUTER_API_KEY) {
    return adaptModel(getOpenRouterClient()('meta-llama/llama-4-maverick:free')) as unknown as LanguageModel;
  }
  if (isHuggingFaceChatConfigured()) {
    return resolveHuggingFaceChatModel(HF_SMALL_CHAT_MODEL);
  }
  if (process.env.GROQ_API_KEY) {
    return adaptModel(groq('openai/gpt-oss-120b')) as unknown as LanguageModel;
  }
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    return adaptModel(google('gemini-2.5-flash')) as unknown as LanguageModel;
  }
  throw new Error(
    '[AnveshAI] No AI provider configured.\n' +
      '  Set HF_API_KEY (free at huggingface.co/settings/tokens)\n' +
      '  or OPENROUTER_API_KEY (free at openrouter.ai)\n' +
      '  or GROQ_API_KEY (free at console.groq.com)\n' +
      '  or LITELLM_BASE_URL (self-hosted on Railway)',
  );
}
