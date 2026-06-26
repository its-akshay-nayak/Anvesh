import { createDataStream, smoothStream, streamText } from 'ai';
import { resolveLanguageModel } from '@/lib/ai/providers';
import { buildRAGContext } from '@/lib/ai/rag-context';
import {
  getChatbotBySlug,
  getChatbotAllSourceIds,
  getChatbotAllLinkedContent,
  getOrCreateStudentSession,
  getStudentMessagesBySessionId,
  saveStudentMessage,
} from '@/lib/db/queries';
import { parsePublicChatRequest } from '@/lib/chatbot/parse-public-chat-body';
import { getChatProviderConfigError } from '@/lib/ai/litellm';
import { publicChatLimiter, publicChatBurstLimiter, checkAll } from '@/lib/rate-limit';

export const maxDuration = 60;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get('slug');
  const sessionToken = searchParams.get('session');

  if (!slug || !sessionToken) {
    return new Response('slug and session are required', { status: 400 });
  }

  const bot = await getChatbotBySlug(slug);
  if (!bot || !bot.isPublic) return new Response('Not found', { status: 404 });

  const session = await getOrCreateStudentSession(bot.id, sessionToken);
  if (!session) return Response.json([]);

  const messages = await getStudentMessagesBySessionId(session.id);
  return Response.json(messages);
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response('Invalid JSON', { status: 400 });
  }

  const parsed = parsePublicChatRequest(body);
  if (!parsed.ok) {
    return Response.json({ errors: parsed.errors }, { status: 422 });
  }

  const { slug, sessionToken, message, studySystemSuffix } = parsed.data;

  // Rate limiting — keyed by session token (anonymous users).
  // Burst check runs first (cheapest to fail fast), then window check.
  const limited = await checkAll([
    { limiter: publicChatBurstLimiter, key: sessionToken },
    { limiter: publicChatLimiter,      key: sessionToken },
  ]);
  if (limited) {
    const retryAfter = Math.ceil((limited.resetAt - Date.now()) / 1000);
    return Response.json(
      {
        error:
          limited.remaining === 0 && limited.limit === 5
            ? 'Slow down — too many messages at once.'
            : 'Message limit reached (30/min). Please wait before continuing.',
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(retryAfter),
          'X-RateLimit-Limit': String(limited.limit),
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': String(Math.ceil(limited.resetAt / 1000)),
        },
      },
    );
  }

  const bot = await getChatbotBySlug(slug);
  if (!bot || !bot.isPublic) return new Response('Chatbot not found', { status: 404 });

  const providerError = getChatProviderConfigError();
  if (providerError) {
    return Response.json({ error: providerError }, { status: 503 });
  }

  const acceptLang = request.headers.get('accept-language') ?? 'en';
  const lang = acceptLang.split(',')[0]?.split(';')[0]?.trim() ?? 'en';

  // ── Parallel: create session + fetch ALL knowledge base content ─────────────
  // getChatbotAllSourceIds returns ManagedFile IDs + embedded CrawledSource IDs.
  // getChatbotAllLinkedContent returns the unified manifest list (files + web).
  const [session, sourceIds, linkedContent] = await Promise.all([
    getOrCreateStudentSession(bot.id, sessionToken, {
      lang,
      userAgent: request.headers.get('user-agent') ?? undefined,
    }),
    getChatbotAllSourceIds(bot.id),
    getChatbotAllLinkedContent(bot.id),
  ]);

  if (!session) return new Response('Session error', { status: 500 });

  await saveStudentMessage({
    sessionId: session.id,
    chatbotId: bot.id,
    role: 'user',
    content: message,
  });

  // ── Parallel: fetch conversation history + build RAG context ────────────────
  const [history, ragResult] = await Promise.all([
    getStudentMessagesBySessionId(session.id),
    buildRAGContext(
      message,
      sourceIds,      // all file IDs + embedded crawled source IDs
      linkedContent,  // all files + crawled URLs for the anti-hallucination manifest
      bot.maxContextTokens ?? 0,
    ),
  ]);

  const conversationHistory = history.slice(-10).map((m) => ({
    role: m.role as 'user' | 'assistant',
    content: m.content,
  }));

  const { contextText, sources, ragUsed, fileManifest, ragFailureNote } = ragResult;

  // ── Build system prompt ──────────────────────────────────────────────────────
  const customSystemPrompt = bot.systemPrompt?.trim() ?? '';

  let ragSection: string;
  if (ragFailureNote) {
    ragSection = `⚠️ ${ragFailureNote}`;
  } else if (ragUsed) {
    ragSection =
      'Use the following course material excerpts to answer the question. ' +
      'Cite facts with inline [1], [2] markers only — students see clickable source links in the UI.\n' +
      'Read ALL excerpts carefully before saying information is missing.\n\n' +
      contextText;
  } else {
    ragSection =
      'No relevant course material was found for this specific question. ' +
      "Be transparent: say you couldn't find this topic in the course materials, " +
      'and offer a helpful general answer if appropriate.';
  }

  const systemPrompt = `You are ${bot.name}, an AI teaching assistant for a course.
${customSystemPrompt ? `\n${customSystemPrompt}\n` : ''}${fileManifest}

${ragSection}

Rules:
- Be encouraging and educational in tone.
- Keep answers clear, structured, and concise.
- When using course materials, cite with [1], [2] only — never write file names, PDF names, or phrases like "provided document" or "course material" in the answer.
- Source documents appear as clickable links below your message; the student can open them directly.
- Never fabricate information not supported by the materials or your general knowledge.
- Always respond in the same language the student used in their message.${studySystemSuffix ?? ''}`;

  // ── Stream response ──────────────────────────────────────────────────────────
  const responseStartedAt = Date.now();

  const dataStream = createDataStream({
    execute: (writer) => {
      const llmModel = resolveLanguageModel(bot.modelId);

      for (const src of sources) {
        writer.writeSource({
          id: src.id,
          url: src.url,
          title: src.title,
          sourceType: 'url',
          ...(src.snippet ? { snippet: src.snippet } : {}),
          ...(src.page ? { page: src.page } : {}),
          ...(src.citationIndex ? { citationIndex: src.citationIndex } : {}),
        });
      }

      const result = streamText({
        model: llmModel,
        system: systemPrompt,
        messages: [
          ...conversationHistory.slice(0, -1),
          { role: 'user', content: message },
        ],
        // Per-chatbot temperature (stored as 0–100 int, convert to 0.0–1.0)
        temperature: (bot.temperature ?? 70) / 100,
        // Per-chatbot max output tokens (0 = use provider default)
        ...(bot.maxTokens && bot.maxTokens > 0 ? { maxTokens: bot.maxTokens } : {}),
        experimental_transform: smoothStream({ chunking: 'word' }),
        onFinish: async ({ text }) => {
          await saveStudentMessage({
            sessionId: session.id,
            chatbotId: bot.id,
            role: 'assistant',
            content: text,
            sources,
            hadKnowledgeBaseHit: ragUsed,
            responseTimeMs: Date.now() - responseStartedAt,
          });
        },
      });

      result.consumeStream();
      result.mergeIntoDataStream(writer);
    },
    onError: (error) => {
      console.error('[public/chat] stream error:', error);
      if (error instanceof Error) {
        // Provider-internal chunk types (e.g. stream-start from @ai-sdk/google) —
        // these should be handled by the ai dist patch but guard here too.
        if (error.message.startsWith('Unhandled chunk type:')) {
          return '';
        }
        if (/api key|unauthorized|401|403/i.test(error.message)) {
          return 'AI API key missing or invalid. Add GROQ_API_KEY to .env.local (free at console.groq.com).';
        }
        if (/not found|404/i.test(error.message)) {
          return 'AI provider unreachable. If using LiteLLM, check LITELLM_BASE_URL — otherwise remove it and use HF_API_KEY or GROQ_API_KEY.';
        }
        return error.message;
      }
      return 'An error occurred while generating the response.';
    },
  });

  return new Response(dataStream, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
