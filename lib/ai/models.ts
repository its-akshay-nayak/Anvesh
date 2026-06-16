export const DEFAULT_CHAT_MODEL = 'chat-model';

export interface ChatModel {
  id: string;
  name: string;
  description: string;
  provider: ModelProvider;
  /** The raw model identifier passed to the SDK */
  modelId: string;
  contextWindow?: number;
  isDefault?: boolean;
  requiresEnv?: string[];
  openSourceModel?: boolean;
}

export type ModelProvider =
  | 'xai'
  | 'openai'
  | 'groq'
  | 'together'
  | 'openrouter'
  | 'anthropic'
  | 'google';

/** Providers used only for embeddings (not chat models) */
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

/** Catalogue of open-source embedding models available via HuggingFace */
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
    notes: 'Dense + sparse + colbert retrieval in one. 8K context.',
  },
];

export const embeddingProviders: EmbeddingProvider[] = [
  {
    id: 'litellm',
    name: 'LiteLLM Proxy',
    logo: '🔁',
    requiresEnv: ['LITELLM_BASE_URL'],
    description:
      'Self-hosted open-source proxy. Routes to HuggingFace, Ollama, or any backend. Truly unlimited & free.',
    free: true,
    signupUrl: 'https://docs.litellm.ai/docs/',
    dimensions: 1024,
  },
  {
    id: 'huggingface-qwen3',
    name: 'Qwen3-Embedding-0.6B (HF)',
    logo: '🤗',
    requiresEnv: ['HF_API_KEY'],
    description:
      'Qwen/Qwen3-Embedding-0.6B — 596M params, 1024-dim, 32K context, 100+ languages. Best open-source model.',
    free: true,
    signupUrl: 'https://huggingface.co/settings/tokens',
    dimensions: 1024,
  },
  {
    id: 'huggingface-gemma',
    name: 'EmbeddingGemma-300M (HF)',
    logo: '🤗',
    requiresEnv: ['HF_API_KEY'],
    description:
      'google/embeddinggemma-300m — 303M params, 768-dim, SOTA under 500M. Built on Gemma 3.',
    free: true,
    signupUrl: 'https://huggingface.co/settings/tokens',
    dimensions: 768,
  },
  {
    id: 'jina',
    name: 'Jina AI',
    logo: '🧬',
    requiresEnv: ['JINA_API_KEY'],
    description: 'jina-embeddings-v3 — 1M tokens/month free, 1536-dim, multilingual.',
    free: true,
    signupUrl: 'https://jina.ai/',
    dimensions: 1536,
  },
  {
    id: 'openai',
    name: 'OpenAI',
    logo: '⊕',
    requiresEnv: ['OPENAI_API_KEY'],
    description: 'text-embedding-3-small — paid per token.',
    free: false,
    signupUrl: 'https://platform.openai.com/',
    dimensions: 1536,
  },
];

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
    id: 'groq',
    name: 'Groq Cloud',
    logo: '⚡',
    requiresEnv: ['GROQ_API_KEY'],
    description:
      'Open-source LLMs (LLaMA 3, Mixtral, Gemma) running on Groq LPUs at 500+ tokens/sec. Free tier.',
    openSource: true,
    signupUrl: 'https://console.groq.com/',
    pricingNote: 'Free tier + pay-per-token',
  },
  {
    id: 'xai',
    name: 'xAI — Grok',
    logo: '✦',
    requiresEnv: ['XAI_API_KEY'],
    description: 'Grok 2 and Grok 3 Mini by xAI. Great default choice.',
    openSource: false,
    signupUrl: 'https://console.x.ai/',
    pricingNote: 'Pay-per-token',
  },
  {
    id: 'together',
    name: 'Together AI',
    logo: '🔗',
    requiresEnv: ['TOGETHER_AI_API_KEY'],
    description:
      '200+ open-source models (LLaMA, Mistral, Qwen, DeepSeek, Falcon, Yi) via cloud inference API.',
    openSource: true,
    signupUrl: 'https://api.together.xyz/',
    pricingNote: 'Pay-per-token, very cheap',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    logo: '🔀',
    requiresEnv: ['OPENROUTER_API_KEY'],
    description:
      'One API key for 300+ models across all providers — GPT-4, Claude, Gemini, LLaMA, Mistral, and more.',
    openSource: true,
    signupUrl: 'https://openrouter.ai/',
    pricingNote: 'Pay-per-token, best for multi-model',
  },
  {
    id: 'anthropic',
    name: 'Anthropic — Claude',
    logo: '◈',
    requiresEnv: ['ANTHROPIC_API_KEY'],
    description: 'Claude 3.5 Sonnet and Claude 3 Haiku. Best for long-form analysis.',
    openSource: false,
    signupUrl: 'https://console.anthropic.com/',
    pricingNote: 'Pay-per-token',
  },
  {
    id: 'google',
    name: 'Google — Gemini',
    logo: '◆',
    requiresEnv: ['GOOGLE_GENERATIVE_AI_API_KEY'],
    description: 'Gemini 1.5 Pro (1M context) and Flash. Best for multimodal and very long docs.',
    openSource: false,
    signupUrl: 'https://aistudio.google.com/',
    pricingNote: 'Free tier + pay-per-token',
  },
  {
    id: 'openai',
    name: 'OpenAI — GPT',
    logo: '⊕',
    requiresEnv: ['OPENAI_API_KEY'],
    description: 'GPT-4o and GPT-4o Mini. Also required for embeddings and reranking.',
    openSource: false,
    signupUrl: 'https://platform.openai.com/',
    pricingNote: 'Pay-per-token',
  },
];

export const chatModels: ChatModel[] = [
  // ── xAI ──────────────────────────────────────────────────────────────────
  {
    id: 'chat-model',
    name: 'Grok 2 Vision',
    description: 'Primary all-purpose model with vision support',
    provider: 'xai',
    modelId: 'grok-2-vision-1212',
    contextWindow: 32768,
    isDefault: true,
    requiresEnv: ['XAI_API_KEY'],
  },
  {
    id: 'chat-model-reasoning',
    name: 'Grok 3 Mini — Reasoning',
    description: 'Step-by-step reasoning, great for math/science courses',
    provider: 'xai',
    modelId: 'grok-3-mini-beta',
    contextWindow: 131072,
    requiresEnv: ['XAI_API_KEY'],
  },

  // ── Groq — fastest open-source inference in the cloud ─────────────────────
  {
    id: 'groq-llama3-70b',
    name: 'LLaMA 3 70B',
    description: "Meta's flagship open-source LLM — ~500 tok/s on Groq",
    provider: 'groq',
    modelId: 'llama3-70b-8192',
    contextWindow: 8192,
    openSourceModel: true,
    requiresEnv: ['GROQ_API_KEY'],
  },
  {
    id: 'groq-llama-3-3-70b',
    name: 'LLaMA 3.3 70B',
    description: "Meta's latest 70B — improved instruction following",
    provider: 'groq',
    modelId: 'llama-3.3-70b-versatile',
    contextWindow: 128000,
    openSourceModel: true,
    requiresEnv: ['GROQ_API_KEY'],
  },
  {
    id: 'groq-llama3-8b',
    name: 'LLaMA 3 8B',
    description: 'Ultra-fast lightweight model, great for Q&A',
    provider: 'groq',
    modelId: 'llama3-8b-8192',
    contextWindow: 8192,
    openSourceModel: true,
    requiresEnv: ['GROQ_API_KEY'],
  },
  {
    id: 'groq-mixtral',
    name: 'Mixtral 8×7B',
    description: "Mistral's mixture-of-experts, great balance of speed and quality",
    provider: 'groq',
    modelId: 'mixtral-8x7b-32768',
    contextWindow: 32768,
    openSourceModel: true,
    requiresEnv: ['GROQ_API_KEY'],
  },
  {
    id: 'groq-gemma2-9b',
    name: 'Gemma 2 9B',
    description: "Google's efficient open-source model",
    provider: 'groq',
    modelId: 'gemma2-9b-it',
    contextWindow: 8192,
    openSourceModel: true,
    requiresEnv: ['GROQ_API_KEY'],
  },
  {
    id: 'groq-deepseek-r1-llama',
    name: 'DeepSeek R1 Distill (LLaMA 70B)',
    description: 'DeepSeek R1 reasoning distilled into LLaMA 70B',
    provider: 'groq',
    modelId: 'deepseek-r1-distill-llama-70b',
    contextWindow: 128000,
    openSourceModel: true,
    requiresEnv: ['GROQ_API_KEY'],
  },

  // ── Together AI — 200+ open-source models via cloud API ───────────────────
  {
    id: 'together-llama3-70b',
    name: 'LLaMA 3 70B',
    description: "Meta's 70B on Together AI cloud",
    provider: 'together',
    modelId: 'meta-llama/Llama-3-70b-chat-hf',
    contextWindow: 8192,
    openSourceModel: true,
    requiresEnv: ['TOGETHER_AI_API_KEY'],
  },
  {
    id: 'together-llama3-1-405b',
    name: 'LLaMA 3.1 405B',
    description: "Meta's biggest open-source model — best quality",
    provider: 'together',
    modelId: 'meta-llama/Meta-Llama-3.1-405B-Instruct-Turbo',
    contextWindow: 131072,
    openSourceModel: true,
    requiresEnv: ['TOGETHER_AI_API_KEY'],
  },
  {
    id: 'together-mistral-7b',
    name: 'Mistral 7B Instruct',
    description: 'Fast, highly capable 7B model',
    provider: 'together',
    modelId: 'mistralai/Mistral-7B-Instruct-v0.3',
    contextWindow: 32768,
    openSourceModel: true,
    requiresEnv: ['TOGETHER_AI_API_KEY'],
  },
  {
    id: 'together-mixtral-8x22b',
    name: 'Mixtral 8×22B',
    description: "Mistral's large MoE model — near-GPT-4 quality",
    provider: 'together',
    modelId: 'mistralai/Mixtral-8x22B-Instruct-v0.1',
    contextWindow: 65536,
    openSourceModel: true,
    requiresEnv: ['TOGETHER_AI_API_KEY'],
  },
  {
    id: 'together-qwen2-72b',
    name: 'Qwen2 72B',
    description: "Alibaba's top multilingual model",
    provider: 'together',
    modelId: 'Qwen/Qwen2-72B-Instruct',
    contextWindow: 128000,
    openSourceModel: true,
    requiresEnv: ['TOGETHER_AI_API_KEY'],
  },
  {
    id: 'together-deepseek-v3',
    name: 'DeepSeek V3',
    description: 'State-of-the-art open-source reasoning model',
    provider: 'together',
    modelId: 'deepseek-ai/DeepSeek-V3',
    contextWindow: 131072,
    openSourceModel: true,
    requiresEnv: ['TOGETHER_AI_API_KEY'],
  },
  {
    id: 'together-codellama-34b',
    name: 'Code LLaMA 34B',
    description: "Meta's code-specialized model — great for CS courses",
    provider: 'together',
    modelId: 'togethercomputer/CodeLlama-34b-Instruct',
    contextWindow: 16384,
    openSourceModel: true,
    requiresEnv: ['TOGETHER_AI_API_KEY'],
  },

  // ── OpenRouter — meta-router for 300+ models ───────────────────────────────
  {
    id: 'openrouter-llama3-70b',
    name: 'LLaMA 3 70B (OpenRouter)',
    description: 'Auto-routed to best available provider for LLaMA 3 70B',
    provider: 'openrouter',
    modelId: 'meta-llama/llama-3-70b-instruct',
    contextWindow: 8192,
    openSourceModel: true,
    requiresEnv: ['OPENROUTER_API_KEY'],
  },
  {
    id: 'openrouter-mistral-large',
    name: 'Mistral Large (OpenRouter)',
    description: "Mistral's top model via OpenRouter",
    provider: 'openrouter',
    modelId: 'mistralai/mistral-large',
    contextWindow: 128000,
    openSourceModel: false,
    requiresEnv: ['OPENROUTER_API_KEY'],
  },
  {
    id: 'openrouter-gemini-pro',
    name: 'Gemini 1.5 Pro (OpenRouter)',
    description: 'Google Gemini via OpenRouter — 1M context',
    provider: 'openrouter',
    modelId: 'google/gemini-pro-1.5',
    contextWindow: 1000000,
    openSourceModel: false,
    requiresEnv: ['OPENROUTER_API_KEY'],
  },
  {
    id: 'openrouter-claude-3-5-sonnet',
    name: 'Claude 3.5 Sonnet (OpenRouter)',
    description: 'Anthropic Claude via OpenRouter',
    provider: 'openrouter',
    modelId: 'anthropic/claude-3.5-sonnet',
    contextWindow: 200000,
    openSourceModel: false,
    requiresEnv: ['OPENROUTER_API_KEY'],
  },

  // ── Anthropic ─────────────────────────────────────────────────────────────
  {
    id: 'anthropic-claude-3-5-sonnet',
    name: 'Claude 3.5 Sonnet',
    description: 'Best all-round Anthropic model',
    provider: 'anthropic',
    modelId: 'claude-3-5-sonnet-20241022',
    contextWindow: 200000,
    requiresEnv: ['ANTHROPIC_API_KEY'],
  },
  {
    id: 'anthropic-claude-3-haiku',
    name: 'Claude 3 Haiku',
    description: 'Fast, cost-effective Anthropic model',
    provider: 'anthropic',
    modelId: 'claude-3-haiku-20240307',
    contextWindow: 200000,
    requiresEnv: ['ANTHROPIC_API_KEY'],
  },

  // ── Google ────────────────────────────────────────────────────────────────
  {
    id: 'google-gemini-1-5-pro',
    name: 'Gemini 1.5 Pro',
    description: "Google's best multimodal model (1M context)",
    provider: 'google',
    modelId: 'gemini-1.5-pro-latest',
    contextWindow: 1000000,
    requiresEnv: ['GOOGLE_GENERATIVE_AI_API_KEY'],
  },
  {
    id: 'google-gemini-1-5-flash',
    name: 'Gemini 1.5 Flash',
    description: 'Fast, affordable — good free tier',
    provider: 'google',
    modelId: 'gemini-1.5-flash-latest',
    contextWindow: 1000000,
    requiresEnv: ['GOOGLE_GENERATIVE_AI_API_KEY'],
  },

  // ── OpenAI ────────────────────────────────────────────────────────────────
  {
    id: 'openai-gpt4o',
    name: 'GPT-4o',
    description: 'Latest flagship OpenAI model',
    provider: 'openai',
    modelId: 'gpt-4o',
    contextWindow: 128000,
    requiresEnv: ['OPENAI_API_KEY'],
  },
  {
    id: 'openai-gpt4o-mini',
    name: 'GPT-4o Mini',
    description: 'Affordable, fast OpenAI model',
    provider: 'openai',
    modelId: 'gpt-4o-mini',
    contextWindow: 128000,
    requiresEnv: ['OPENAI_API_KEY'],
  },
];

/** Returns only the models whose required env vars are set */
export function getAvailableModels(): ChatModel[] {
  return chatModels.filter((m) => {
    if (!m.requiresEnv?.length) return true;
    return m.requiresEnv.every((key) => !!process.env[key]);
  });
}

/** Look up a model definition by its ID, falling back to the default */
export function getModelById(id: string): ChatModel {
  return chatModels.find((m) => m.id === id) ?? chatModels[0];
}
