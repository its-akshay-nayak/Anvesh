import { createDataStream, smoothStream, streamText, embed } from 'ai';
import { PgVector } from '@mastra/pg';
import { resolveLanguageModel, resolveSmallModel } from '@/lib/ai/providers';
import { getEmbeddingModel } from '@/lib/ai/embeddings';
import { rerank } from '@mastra/rag';
import { z } from 'zod';
import {
  getChatbotBySlug,
  getChatbotFileIds,
  getOrCreateStudentSession,
  getStudentMessagesBySessionId,
  saveStudentMessage,
} from '@/lib/db/queries';

export const maxDuration = 60;

const requestSchema = z.object({
  slug: z.string(),
  sessionToken: z.string().min(10),
  message: z.string().min(1).max(4000),
  /** Optional study-mode preferences suffix injected by the student-facing StudyModeUI */
  studySystemSuffix: z.string().max(1000).optional(),
});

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

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ errors: parsed.error.flatten() }, { status: 422 });
  }

  const { slug, sessionToken, message, studySystemSuffix } = parsed.data;

  const bot = await getChatbotBySlug(slug);
  if (!bot || !bot.isPublic) return new Response('Chatbot not found', { status: 404 });

  // Store browser locale for session metadata only — not used for language instruction.
  // Language detection is handled directly in the system prompt (see below),
  // which tells the model to always match the student's message language.
  const acceptLang = request.headers.get('accept-language') ?? 'en';
  const lang = acceptLang.split(',')[0]?.split(';')[0]?.trim() ?? 'en';

  const session = await getOrCreateStudentSession(bot.id, sessionToken, {
    lang,
    userAgent: request.headers.get('user-agent') ?? undefined,
  });

  if (!session) return new Response('Session error', { status: 500 });

  await saveStudentMessage({
    sessionId: session.id,
    chatbotId: bot.id,
    role: 'user',
    content: message,
  });

  // Retrieve previous messages for context
  const history = await getStudentMessagesBySessionId(session.id);
  const conversationHistory = history.slice(-10).map((m) => ({
    role: m.role as 'user' | 'assistant',
    content: m.content,
  }));

  // Vector search scoped to this chatbot's files
  const fileIds = await getChatbotFileIds(bot.id);
  let sources: Array<{ id: string; url: string; title: string }> = [];
  let hadKnowledgeBaseHit = false;
  let contextText = '';

  if (fileIds.length > 0) {
    try {
      const { embedding } = await embed({
        value: message,
        model: getEmbeddingModel(),
      });

      const pgVector = new PgVector({
        connectionString: process.env.POSTGRES_URL as string,
      });

      const results = await pgVector.query({
        indexName: process.env.INDEX_NAME as string,
        queryVector: embedding,
        topK: 10,
        filter: { fileId: fileIds },
      });

      if (results.length > 0) {
        const reranked = await rerank(results, message, resolveSmallModel(), { topK: 5 });

        sources = reranked.map((r) => ({
          id: r.result.id,
          url: r.result.metadata?.blobUrl ?? '',
          title: r.result.metadata?.title ?? r.result.metadata?.fileName ?? 'Document',
        }));

        contextText = reranked
          .map((r, i) => `[Source ${i + 1}] ${r.result.metadata?.text ?? ''}`)
          .join('\n\n');

        hadKnowledgeBaseHit = reranked.length > 0;
      }
    } catch (err) {
      console.error('Vector search failed:', err);
    }
  }

  const customSystemPrompt = bot.systemPrompt ?? '';

  const systemPrompt = `You are ${bot.name}, an AI assistant for a course.
${customSystemPrompt}

${hadKnowledgeBaseHit ? `Use the following course material excerpts to answer the student's question. Always cite sources using [1], [2] etc.\n\n${contextText}` : "No course material found for this question. Be transparent: say you couldn't find this topic in the course materials, and offer a helpful general answer if appropriate."}

Rules:
- Be encouraging and educational in tone.
- Keep answers clear and well-structured.
- If course material is provided, always ground your answer in it.
- Do not make up information not supported by the materials.
- ALWAYS respond in the same language the student used in their message. If they write in Spanish, respond in Spanish. If they write in French, respond in French. Auto-detect from the message content itself — do not rely on any header or setting.${studySystemSuffix ?? ''}`;

  const dataStream = createDataStream({
    execute: (writer) => {
      const llmModel = resolveLanguageModel(bot.modelId);

      for (const src of sources) {
        writer.writeSource({
          id: src.id,
          url: src.url,
          title: src.title,
          sourceType: 'url',
        });
      }

      const result = streamText({
        model: llmModel,
        system: systemPrompt,
        messages: [
          ...conversationHistory.slice(0, -1),
          { role: 'user', content: message },
        ],
        // Opt out of provider training on student data
        experimental_providerMetadata: {
          openai: { store: false },
          anthropic: { metadata: { 'anthropic-beta': 'no-store' } },
        },
        experimental_transform: smoothStream({ chunking: 'word' }),
        onFinish: async ({ text }) => {
          await saveStudentMessage({
            sessionId: session.id,
            chatbotId: bot.id,
            role: 'assistant',
            content: text,
            sources,
            hadKnowledgeBaseHit,
          });
        },
      });

      result.consumeStream();
      result.mergeIntoDataStream(writer);
    },
    onError: () => 'An error occurred while generating the response.',
  });

  return new Response(dataStream);
}
