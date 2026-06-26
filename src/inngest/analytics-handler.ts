import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { count, countDistinct, eq, and, gte, lt, avg, sql } from 'drizzle-orm';
import {
  chatbot,
  studentMessage,
  chatbotAnalyticsSummary,
} from '@/lib/db/schema';

function getDb() {
  const client = postgres(process.env.POSTGRES_URL as string, { max: 1 });
  return { db: drizzle(client), client };
}

type RollupCtx = {
  step: {
    run: (name: string, fn: () => Promise<unknown>) => Promise<unknown>;
  };
};

export async function runAnalyticsRollup(ctx: RollupCtx) {
  const { step } = ctx;

  const allBots = (await step.run('fetch-chatbots', async () => {
    const { db, client } = getDb();
    try {
      return db.select({ id: chatbot.id }).from(chatbot);
    } finally {
      await client.end();
    }
  })) as Array<{ id: string }>;

  const yesterday = new Date();
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  yesterday.setUTCHours(0, 0, 0, 0);
  const today = new Date(yesterday);
  today.setUTCDate(today.getUTCDate() + 1);

  const dateStr = yesterday.toISOString().split('T')[0];

  for (const bot of allBots) {
    await step.run(`rollup-${bot.id}`, async () => {
      const { db, client } = getDb();
      try {
        const [stats] = await db
          .select({
            totalMessages: count(studentMessage.id),
            uniqueSessions: countDistinct(studentMessage.sessionId),
            avgRating: avg(studentMessage.isHelpful),
            avgResponseTimeMs: avg(studentMessage.responseTimeMs),
            unansweredCount: count(
              sql`CASE WHEN ${studentMessage.hadKnowledgeBaseHit} = false AND ${studentMessage.role} = 'assistant' THEN 1 END`,
            ),
          })
          .from(studentMessage)
          .where(
            and(
              eq(studentMessage.chatbotId, bot.id),
              gte(studentMessage.createdAt, yesterday),
              lt(studentMessage.createdAt, today),
            ),
          );

        if (!stats || stats.totalMessages === 0) return;

        const topQuestionRows = await db
          .select({ content: studentMessage.content })
          .from(studentMessage)
          .where(
            and(
              eq(studentMessage.chatbotId, bot.id),
              eq(studentMessage.role, 'user'),
              gte(studentMessage.createdAt, yesterday),
              lt(studentMessage.createdAt, today),
            ),
          )
          .limit(10);

        const topQuestions = topQuestionRows.map((r) =>
          r.content.length > 120 ? `${r.content.slice(0, 120)}…` : r.content,
        );

        await db
          .insert(chatbotAnalyticsSummary)
          .values({
            chatbotId: bot.id,
            date: dateStr,
            totalMessages: stats.totalMessages,
            uniqueSessions: stats.uniqueSessions,
            avgResponseRating: stats.avgRating !== null ? Number(stats.avgRating) : null,
            avgResponseTimeMs:
              stats.avgResponseTimeMs !== null
                ? Number(stats.avgResponseTimeMs)
                : null,
            topQuestions,
            unansweredCount: stats.unansweredCount,
          })
          .onConflictDoNothing();
      } finally {
        await client.end();
      }
    });
  }

  return { rolledUp: allBots.length, date: dateStr };
}
