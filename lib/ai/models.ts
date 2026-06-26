/**
 * AnveshAI — Chat & Embedding Model Catalogue
 *
 * 100% open-source / free-tier model stack
 *
 * ┌──────────────────────────────────────────────────────────────────────┐
 * │  OPENROUTER  (OPENROUTER_API_KEY)                                    │
 * │   400+ models via one free key; append ":free" for zero-cost access  │
 * │   Free: 20 req/min, 200 req/day per model — no credit card           │
 * │   Sign up: https://openrouter.ai/                                    │
 * ├──────────────────────────────────────────────────────────────────────┤
 * │  HUGGING FACE  (HF_API_KEY)  — Inference Providers router (FREE)      │
 * │   Chat: Llama 3.1/3.3, Qwen 2.5 via router.huggingface.co             │
 * │   Embeddings: Qwen3-Embedding, EmbeddingGemma, BGE (same key)        │
 * │   Sign up: https://huggingface.co/settings/tokens                     │
 * ├──────────────────────────────────────────────────────────────────────┤
 * │   Fastest inference (500–1000 tok/s), generous free dev tier         │
 * │   Sign up: https://console.groq.com/                                 │
 * ├──────────────────────────────────────────────────────────────────────┤
 * │  GOOGLE GEMINI  (GOOGLE_GENERATIVE_AI_API_KEY)                        │
 * │   Free tier: 15 RPM, 1M tok/min on Flash models                      │
 * │   Sign up: https://aistudio.google.com/                              │
 * ├──────────────────────────────────────────────────────────────────────┤
 * │  LITELLM PROXY  (LITELLM_BASE_URL) — self-hosted on Railway           │
 * │   Routes to any backend above; free when self-hosted                 │
 * └──────────────────────────────────────────────────────────────────────┘
 *
 * No paid closed-source APIs. No credit card required to start.
 */

export const DEFAULT_CHAT_MODEL = 'hf-llama3-8b';

export interface ChatModel {
  id: string;
  name: string;
  description: string;
  provider: ModelProvider;
  /** Raw model identifier passed to the provider SDK */
  modelId: string;
  contextWindow?: number;
  isDefault?: boolean;
  /** Env vars required for this model */
  requiresEnv?: string[];
  /** Whether the underlying weights are open-source */
  openSourceModel?: boolean;
  /** Approximate tokens/sec on the serving infrastructure */
  speedTps?: number;
  /** Visual badge label shown in the UI */
  badge?: string;
}

export type ModelProvider = 'openrouter' | 'huggingface' | 'groq' | 'google';

// ─── Embedding providers ──────────────────────────────────────────────────────

export interface EmbeddingProvider {
  id: string;
  name: string;
  logo: string;
  requiresEnv: string[];
  description: string;
  free: boolean;
  signupUrl: string;
  dimensions: number;
}

export interface EmbeddingModelSpec {
  id: string;
  hfId: string;
  name: string;
  params: string;
  nativeDim: number;
  mrlMinDim: number;
  contextK: number;
  languages: string;
  notes: string;
}

export const openSourceEmbeddingModels: EmbeddingModelSpec[] = [
  {
    id: 'qwen3-embedding-0.6b',
    hfId: 'Qwen/Qwen3-Embedding-0.6B',
    name: 'Qwen3-Embedding 0.6B',
    params: '596M',
    nativeDim: 1024,
    mrlMinDim: 32,
    contextK: 32,
    languages: '100+',
    notes: 'Best overall open-source embedding. 32K context, MRL 32–1024 dims.',
  },
  {
    id: 'embeddinggemma-300m',
    hfId: 'google/embeddinggemma-300m',
    name: 'EmbeddingGemma 300M',
    params: '303M',
    nativeDim: 768,
    mrlMinDim: 128,
    contextK: 2,
    languages: '100+',
    notes: 'State-of-the-art under 500M. Built on Gemma 3. MRL 128–768 dims.',
  },
  {
    id: 'bge-base-en',
    hfId: 'BAAI/bge-base-en-v1.5',
    name: 'BGE Base EN v1.5',
    params: '109M',
    nativeDim: 768,
    mrlMinDim: 768,
    contextK: 0.5,
    languages: 'English',
    notes: 'Battle-tested, fast, English-only. Classic choice for RAG.',
  },
  {
    id: 'bge-m3',
    hfId: 'BAAI/bge-m3',
    name: 'BGE-M3',
    params: '570M',
    nativeDim: 1024,
    mrlMinDim: 1024,
    contextK: 8,
    languages: '100+',
    notes: 'Dense + sparse + colbert retrieval. 8K context, multilingual.',
  },
];

export const embeddingProviders: EmbeddingProvider[] = [
  {
    id: 'litellm',
    name: 'LiteLLM Proxy',
    logo: '🔁',
    requiresEnv: ['LITELLM_BASE_URL'],
    description: 'Self-hosted proxy. Routes to HuggingFace or any backend. Truly unlimited & free.',
    free: true,
    signupUrl: 'https://docs.litellm.ai/',
    dimensions: 1024,
  },
  {
    id: 'huggingface-qwen3',
    name: 'Qwen3-Embedding-0.6B (HF)',
    logo: '🤗',
    requiresEnv: ['HF_API_KEY'],
    description: 'Qwen/Qwen3-Embedding-0.6B — 596M params, 1024-dim, 32K ctx, 100+ languages.',
    free: true,
    signupUrl: 'https://huggingface.co/settings/tokens',
    dimensions: 1024,
  },
  {
    id: 'huggingface-gemma',
    name: 'EmbeddingGemma-300M (HF)',
    logo: '🤗',
    requiresEnv: ['HF_API_KEY'],
    description: 'google/embeddinggemma-300m — 303M params, 768-dim, SOTA under 500M.',
    free: true,
    signupUrl: 'https://huggingface.co/settings/tokens',
    dimensions: 768,
  },
  {
    id: 'jina',
    name: 'Jina AI',
    logo: '🧬',
    requiresEnv: ['JINA_API_KEY'],
    description: 'jina-embeddings-v3 — 1M tokens/month free, multilingual.',
    free: true,
    signupUrl: 'https://jina.ai/',
    dimensions: 1536,
  },
];

// ─── Provider groups (chat) ───────────────────────────────────────────────────

export interface ProviderGroup {
  id: ModelProvider;
  name: string;
  logo: string;
  requiresEnv: string[];
  description: string;
  openSource: boolean;
  signupUrl: string;
  pricingNote: string;
}

export const providerGroups: ProviderGroup[] = [
  {
    id: 'openrouter',
    name: 'OpenRouter',
    logo: '🌐',
    requiresEnv: ['OPENROUTER_API_KEY'],
    description:
      'One free key — 400+ models. Qwen 3 235B, NVIDIA Nemotron 253B, Llama 4 Maverick and more via ":free" models.',
    openSource: true,
    signupUrl: 'https://openrouter.ai/',
    pricingNote: 'Free tier: 20 req/min · 200 req/day per model',
  },
  {
    id: 'huggingface',
    name: 'Hugging Face',
    logo: '🤗',
    requiresEnv: ['HF_API_KEY'],
    description:
      'Free Inference Providers — Llama 3.1/3.3, Qwen 2.5 chat models. Same key as embeddings.',
    openSource: true,
    signupUrl: 'https://huggingface.co/settings/tokens',
    pricingNote: 'Free tier · Same HF_API_KEY as embeddings',
  },
  {
    id: 'groq',
    name: 'Groq',
    logo: '⚡',
    requiresEnv: ['GROQ_API_KEY'],
    description:
      'Open-weight models (GPT-OSS 120B, LLaMA 4, Qwen3) on LPU hardware at 500–1000 tok/s.',
    openSource: true,
    signupUrl: 'https://console.groq.com/',
    pricingNote: 'Free dev tier · Pay-per-token in prod',
  },
  {
    id: 'google',
    name: 'Google Gemini',
    logo: '◆',
    requiresEnv: ['GOOGLE_GENERATIVE_AI_API_KEY'],
    description: 'Gemini 3.5 / 2.5 Flash — frontier quality, generous free tier, 1M context.',
    openSource: false,
    signupUrl: 'https://aistudio.google.com/',
    pricingNote: 'Free tier: 15 RPM / 1M tok/min',
  },
];

// ─── Chat model catalogue ─────────────────────────────────────────────────────

export const chatModels: ChatModel[] = [
  // ══════════════════════════════════════════════════════════════════════
  //  HUGGING FACE  — free Inference Providers (same HF_API_KEY as embeddings)
  //  Router: router.huggingface.co/v1
  // ══════════════════════════════════════════════════════════════════════

  {
    id: 'hf-llama3-8b',
    name: 'Llama 3.1 8B (HF)',
    description: 'Meta Llama 3.1 8B — free HF Inference, fast everyday chat & RAG',
    provider: 'huggingface',
    modelId: 'meta-llama/Llama-3.1-8B-Instruct',
    contextWindow: 131072,
    isDefault: true,
    openSourceModel: true,
    badge: 'Free',
    requiresEnv: ['HF_API_KEY'],
  },
  {
    id: 'hf-llama3-70b',
    name: 'Llama 3.3 70B (HF)',
    description: "Meta Llama 3.3 70B — stronger reasoning, free via Hugging Face",
    provider: 'huggingface',
    modelId: 'meta-llama/Llama-3.3-70B-Instruct',
    contextWindow: 131072,
    openSourceModel: true,
    badge: 'Recommended',
    requiresEnv: ['HF_API_KEY'],
  },
  {
    id: 'hf-qwen7b',
    name: 'Qwen 2.5 7B (HF)',
    description: 'Alibaba Qwen 2.5 7B — fast multilingual chat, free on HF',
    provider: 'huggingface',
    modelId: 'Qwen/Qwen2.5-7B-Instruct',
    contextWindow: 131072,
    openSourceModel: true,
    requiresEnv: ['HF_API_KEY'],
  },
  {
    id: 'hf-qwen72b',
    name: 'Qwen 2.5 72B (HF)',
    description: 'Alibaba Qwen 2.5 72B — top quality open model on free HF tier',
    provider: 'huggingface',
    modelId: 'Qwen/Qwen2.5-72B-Instruct',
    contextWindow: 131072,
    openSourceModel: true,
    badge: 'Best HF',
    requiresEnv: ['HF_API_KEY'],
  },

  // ══════════════════════════════════════════════════════════════════════
  //  OPENROUTER  — free ":free" models, one API key, 400+ models
  //  Rate limit: 20 req/min, 200 req/day per free model
  // ══════════════════════════════════════════════════════════════════════

  // Llama 4 Maverick — Meta's flagship MoE, 400B total params, 17B active
  {
    id: 'or-llama4-maverick',
    name: 'Llama 4 Maverick',
    description: "Meta's MoE flagship — 400B total / 17B active, 128K ctx, FREE on OpenRouter",
    provider: 'openrouter',
    modelId: 'meta-llama/llama-4-maverick:free',
    contextWindow: 131072,
    openSourceModel: true,
    badge: 'Best Free',
    requiresEnv: ['OPENROUTER_API_KEY'],
  },

  // Llama 4 Scout — smaller MoE, ultra-fast on OpenRouter
  {
    id: 'or-llama4-scout',
    name: 'Llama 4 Scout',
    description: 'Meta Llama 4 Scout MoE — 109B total / 17B active, fast & free',
    provider: 'openrouter',
    modelId: 'meta-llama/llama-4-scout:free',
    contextWindow: 131072,
    openSourceModel: true,
    badge: 'New',
    requiresEnv: ['OPENROUTER_API_KEY'],
  },

  // Qwen 3 235B — Alibaba's full 235B model (not the distilled 32B on Groq)
  {
    id: 'or-qwen3-235b',
    name: 'Qwen 3 235B',
    description: "Alibaba's FULL 235B model — top coding, math & multilingual. FREE",
    provider: 'openrouter',
    modelId: 'qwen/qwen3-235b-a22b:free',
    contextWindow: 131072,
    openSourceModel: true,
    badge: '235B',
    requiresEnv: ['OPENROUTER_API_KEY'],
  },

  // NVIDIA Nemotron Ultra 253B — NVIDIA's open-weight reasoning giant
  {
    id: 'or-nemotron-253b',
    name: 'NVIDIA Nemotron 253B',
    description: "NVIDIA's 253B open-weight — frontier reasoning and coding. FREE",
    provider: 'openrouter',
    modelId: 'nvidia/llama-3.1-nemotron-ultra-253b-v1:free',
    contextWindow: 131072,
    openSourceModel: true,
    badge: '253B',
    requiresEnv: ['OPENROUTER_API_KEY'],
  },

  // DeepSeek R1 (full, latest) — best open-source reasoning model
  {
    id: 'or-deepseek-r1',
    name: 'DeepSeek R1',
    description: 'Full DeepSeek R1 — chain-of-thought reasoning, math & science. FREE',
    provider: 'openrouter',
    modelId: 'deepseek/deepseek-r1:free',
    contextWindow: 131072,
    openSourceModel: true,
    badge: 'Reasoning',
    requiresEnv: ['OPENROUTER_API_KEY'],
  },

  // Mistral Small 3.2 — fast, efficient, great for instruction following
  {
    id: 'or-mistral-small',
    name: 'Mistral Small 3.2 24B',
    description: "Mistral's efficient 24B — fast instruction following & tool use. FREE",
    provider: 'openrouter',
    modelId: 'mistralai/mistral-small-3.2-24b-instruct:free',
    contextWindow: 131072,
    openSourceModel: true,
    requiresEnv: ['OPENROUTER_API_KEY'],
  },

  // Gemma 3 27B — Google's best open-source model
  {
    id: 'or-gemma3-27b',
    name: 'Gemma 3 27B',
    description: "Google's open-source 27B — strong multilingual & reasoning. FREE",
    provider: 'openrouter',
    modelId: 'google/gemma-3-27b-it:free',
    contextWindow: 131072,
    openSourceModel: true,
    requiresEnv: ['OPENROUTER_API_KEY'],
  },

  // LLaMA 3.3 70B via OpenRouter — reliable fallback
  {
    id: 'or-llama3-70b',
    name: 'LLaMA 3.3 70B',
    description: 'Meta LLaMA 3.3 70B — proven, reliable, 128K context. FREE',
    provider: 'openrouter',
    modelId: 'meta-llama/llama-3.3-70b-instruct:free',
    contextWindow: 131072,
    openSourceModel: true,
    requiresEnv: ['OPENROUTER_API_KEY'],
  },

  // ══════════════════════════════════════════════════════════════════════
  //  GROQ  — fastest open-weight inference (LPUs, 500–1000 tok/s)
  //  Use when speed matters more than model size
  // ══════════════════════════════════════════════════════════════════════

  // GPT-OSS 120B — OpenAI's open-weight flagship on Groq
  {
    id: 'gpt-oss-120b',
    name: 'GPT-OSS 120B (Groq)',
    description: "OpenAI's 120B open-weight — 500 tok/s on Groq LPUs, best speed/quality",
    provider: 'groq',
    modelId: 'openai/gpt-oss-120b',
    contextWindow: 131072,
    openSourceModel: true,
    speedTps: 500,
    badge: 'Fast',
    requiresEnv: ['GROQ_API_KEY'],
  },

  // Llama 4 Scout — Meta's newest, 750 tok/s on Groq
  {
    id: 'llama-4-scout-groq',
    name: 'Llama 4 Scout (Groq)',
    description: 'Meta Llama 4 Scout on Groq — 750 tok/s, best real-time performance',
    provider: 'groq',
    modelId: 'meta-llama/llama-4-scout-17b-16e-instruct',
    contextWindow: 131072,
    openSourceModel: true,
    speedTps: 750,
    badge: 'Fastest',
    requiresEnv: ['GROQ_API_KEY'],
  },

  // Qwen 3 32B — 400 tok/s on Groq
  {
    id: 'qwen3-32b-groq',
    name: 'Qwen 3 32B (Groq)',
    description: "Alibaba Qwen 3 32B on Groq — top coding & multilingual at 400 tok/s",
    provider: 'groq',
    modelId: 'qwen/qwen3-32b',
    contextWindow: 131072,
    openSourceModel: true,
    speedTps: 400,
    requiresEnv: ['GROQ_API_KEY'],
  },

  // LLaMA 3.3 70B — battle-tested, production-proven
  {
    id: 'groq-llama3-70b',
    name: 'LLaMA 3.3 70B (Groq)',
    description: "Meta's 70B flagship on Groq — reliable, 280 tok/s, excellent RAG",
    provider: 'groq',
    modelId: 'llama-3.3-70b-versatile',
    contextWindow: 131072,
    openSourceModel: true,
    speedTps: 280,
    requiresEnv: ['GROQ_API_KEY'],
  },

  // GPT-OSS 20B — 1000 tok/s
  {
    id: 'gpt-oss-20b',
    name: 'GPT-OSS 20B (Groq)',
    description: "OpenAI's 20B open-weight — 1000 tok/s, ideal for quick tasks",
    provider: 'groq',
    modelId: 'openai/gpt-oss-20b',
    contextWindow: 131072,
    openSourceModel: true,
    speedTps: 1000,
    badge: 'Ultra-Fast',
    requiresEnv: ['GROQ_API_KEY'],
  },

  // LLaMA 3.1 8B — 560 tok/s real-time
  {
    id: 'groq-llama3-8b',
    name: 'LLaMA 3.1 8B (Groq)',
    description: '560 tok/s — best for real-time, instant response use cases',
    provider: 'groq',
    modelId: 'llama-3.1-8b-instant',
    contextWindow: 131072,
    openSourceModel: true,
    speedTps: 560,
    requiresEnv: ['GROQ_API_KEY'],
  },

  // ══════════════════════════════════════════════════════════════════════
  //  GOOGLE GEMINI  — free-tier fallback, best multimodal quality
  // ══════════════════════════════════════════════════════════════════════

  {
    id: 'gemini-3-5-flash',
    name: 'Gemini 3.5 Flash',
    description: "Google's frontier stable model — top-tier quality, 1M context",
    provider: 'google',
    modelId: 'gemini-3.5-flash',
    contextWindow: 1000000,
    openSourceModel: false,
    badge: 'Latest',
    requiresEnv: ['GOOGLE_GENERATIVE_AI_API_KEY'],
  },
  {
    id: 'gemini-2-5-flash',
    name: 'Gemini 2.5 Flash',
    description: 'Best price-performance — reasoning support, 1M context, free tier',
    provider: 'google',
    modelId: 'gemini-2.5-flash',
    contextWindow: 1000000,
    openSourceModel: false,
    badge: 'Recommended',
    requiresEnv: ['GOOGLE_GENERATIVE_AI_API_KEY'],
  },
  {
    id: 'gemini-2-5-pro',
    name: 'Gemini 2.5 Pro',
    description: "Google's most advanced — deep reasoning, coding, complex tasks",
    provider: 'google',
    modelId: 'gemini-2.5-pro',
    contextWindow: 1000000,
    openSourceModel: false,
    requiresEnv: ['GOOGLE_GENERATIVE_AI_API_KEY'],
  },
];

/** Returns only the models whose required env vars are set */
export function getAvailableModels(): ChatModel[] {
  return chatModels.filter((m) => {
    if (!m.requiresEnv?.length) return true;
    return m.requiresEnv.every((key) => !!process.env[key]);
  });
}

/** Look up a model definition by its ID, falling back to the first available model */
export function getModelById(id: string): ChatModel {
  const found = chatModels.find((m) => m.id === id);
  if (found) return found;
  const available = getAvailableModels();
  return available[0] ?? chatModels[0];
}
