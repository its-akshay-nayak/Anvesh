import { auth } from '@/app/(auth)/auth';
import { getUser } from '@/lib/db/queries';
import { db } from '@/lib/db';
import {
  user,
  managedFile,
  chat,
  chatbot,
  studentSession,
  studentMessage,
  crawledSource,
} from '@/lib/db/schema';
import { sql } from 'drizzle-orm';
import { providerGroups, embeddingProviders } from '@/lib/ai/models';
import { getEffectiveVectorDimension } from '@/lib/ai/embeddings';
import fs from 'node:fs';
import path from 'node:path';

export async function GET() {
  const session = await auth();
  if (!session?.user?.email) return new Response('Unauthorized', { status: 401 });
  const [me] = await getUser(session.user.email);
  if (!me?.isAdmin) return new Response('Forbidden', { status: 403 });

  // Table row counts
  const tables = [
    { name: 'User', table: user },
    { name: 'Chat', table: chat },
    { name: 'ManagedFile', table: managedFile },
    { name: 'Chatbot', table: chatbot },
    { name: 'StudentSession', table: studentSession },
    { name: 'StudentMessage', table: studentMessage },
    { name: 'CrawledSource', table: crawledSource },
  ];

  const counts: Record<string, number> = {};
  await Promise.allSettled(
    tables.map(async ({ name, table }) => {
      const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(table);
      counts[name] = count;
    }),
  );

  // Migrations on disk
  const migrationsDir = path.join(process.cwd(), 'lib/db/migrations');
  let migrations: string[] = [];
  try {
    migrations = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort();
  } catch {
    migrations = [];
  }

  // Provider / API key status
  const providers = providerGroups.map((g) => ({
    id: g.id,
    name: g.name,
    logo: g.logo,
    openSource: g.openSource,
    keys: g.requiresEnv.map((k) => ({
      key: k,
      set: !!process.env[k],
    })),
    available: g.requiresEnv.every((k) => !!process.env[k]),
  }));

  // System info
  const sysInfo = {
    nodeVersion: process.version,
    environment: process.env.NODE_ENV ?? 'development',
    postgresUrl: process.env.POSTGRES_URL ? '✓ connected' : '✗ not set',
    redisUrl: process.env.REDIS_URL ? '✓ connected' : '✗ not set',
    blobStore: process.env.BLOB_READ_WRITE_TOKEN ? '✓ connected' : '✗ not set',
    inngest: process.env.INNGEST_EVENT_KEY ? '✓ configured' : 'local dev mode',
    litellmProxy: process.env.LITELLM_BASE_URL
      ? `✓ ${process.env.LITELLM_BASE_URL}`
      : '✗ not set (direct provider mode)',
    vectorIndex: process.env.INDEX_NAME ?? 'document_embeddings',
    vectorDimension: String(getEffectiveVectorDimension()),
    embeddingModel: process.env.LITELLM_EMBEDDING_MODEL
      ?? process.env.HF_EMBEDDING_MODEL
      ?? (process.env.HF_API_KEY ? 'BAAI/bge-base-en-v1.5' : 'text-embedding-3-small'),
  };

  // Embedding provider status
  const activeEmbeddingProvider = process.env.LITELLM_BASE_URL
    ? 'litellm'
    : process.env.HF_API_KEY
    ? 'huggingface'
    : process.env.JINA_API_KEY
    ? 'jina'
    : process.env.OPENAI_API_KEY
    ? 'openai'
    : null;

  const embeddingStatus = embeddingProviders.map((p) => ({
    ...p,
    active: p.id === activeEmbeddingProvider,
    keySet: p.requiresEnv.every((k) => !!process.env[k]),
  }));

  return Response.json({
    counts,
    migrations,
    providers,
    embeddingStatus,
    sysInfo,
  });
}
