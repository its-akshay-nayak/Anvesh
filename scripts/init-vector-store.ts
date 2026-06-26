/**
 * scripts/init-vector-store.ts
 *
 * One-time setup: creates the pgvector index used for document embeddings.
 *
 * Run:   pnpm db:init-vector-store
 * Re-create after model change:
 *        FORCE_VECTOR_REINIT=1 pnpm db:init-vector-store
 *
 * Dimension is inferred from HF_EMBEDDING_MODEL (default 1024 for BAAI/bge-m3).
 * Override with VECTOR_DIMENSION in .env.local if using MRL truncation.
 */

import { config } from 'dotenv';
config({ path: '.env.local' });
config({ path: '.env.development' });

import { PgVector } from '@mastra/pg';
import { getEffectiveVectorDimension } from '../lib/ai/embeddings';

const INDEX_NAME = process.env.INDEX_NAME ?? 'document_embeddings';
const VECTOR_DIMENSION = getEffectiveVectorDimension();
const FORCE_REINIT = process.env.FORCE_VECTOR_REINIT === '1';

async function initVectorStore() {
  if (!process.env.POSTGRES_URL) {
    console.error('❌ POSTGRES_URL is not defined in your .env.local');
    process.exit(1);
  }

  console.log(`📐 Index "${INDEX_NAME}" → ${VECTOR_DIMENSION} dimensions`);

  const vectorStore = new PgVector({ connectionString: process.env.POSTGRES_URL });

  const indexes = await vectorStore.listIndexes();
  if (indexes.includes(INDEX_NAME)) {
    const stats = await vectorStore.describeIndex(INDEX_NAME);
    if (stats.dimension === VECTOR_DIMENSION) {
      console.log(`✅ Index already exists with correct dimensions (${VECTOR_DIMENSION}d).`);
      await vectorStore.disconnect();
      return;
    }

    console.log(
      `⚠️  Dimension mismatch: index has ${stats.dimension}d, model needs ${VECTOR_DIMENSION}d.`,
    );

    if (!FORCE_REINIT) {
      console.error(
        `\nRe-create the index (deletes all embedded vectors):\n` +
          `  FORCE_VECTOR_REINIT=1 pnpm db:init-vector-store\n`,
      );
      await vectorStore.disconnect();
      process.exit(1);
    }

    console.log('🗑️  Deleting old index…');
    await vectorStore.deleteIndex(INDEX_NAME);
  }

  console.log('⏳ Creating vector index…');
  try {
    await vectorStore.createIndex({
      indexName: INDEX_NAME,
      dimension: VECTOR_DIMENSION,
      metric: 'cosine',
    });
    console.log(`✅ Vector index "${INDEX_NAME}" (${VECTOR_DIMENSION}d, cosine) is ready.`);
    console.log('\n💡 Re-upload files or retry failed Inngest runs to re-embed.');
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error('❌ Failed to create vector index:', msg);
    process.exit(1);
  } finally {
    await vectorStore.disconnect();
  }
}

initVectorStore();
