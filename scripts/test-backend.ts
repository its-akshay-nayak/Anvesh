#!/usr/bin/env tsx
/**
 * Test AI backend locally before deploying.
 *
 *   pnpm test:backend              # providers + embeddings
 *   pnpm test:backend -- --chat    # also hit /api/public/chat (needs pnpm dev)
 *   pnpm test:backend -- --slug python
 */
import { config } from 'dotenv';
config({ path: '.env.local' });

import { streamText } from 'ai';
import { embedMany } from 'ai';
import { getChatProviderConfigError, isLiteLLMConfigured } from '../lib/ai/litellm';
import { getEmbeddingModel, getEffectiveVectorDimension } from '../lib/ai/embeddings';
import { resolveLanguageModel, resolveSmallModel } from '../lib/ai/providers';
import { getAvailableModels } from '../lib/ai/models';

const args = process.argv.slice(2);
const testLiveChat = args.includes('--chat');
const slug = args.includes('--slug')
  ? args[args.indexOf('--slug') + 1]
  : 'python';
const baseUrl = process.env.TEST_BASE_URL ?? 'http://localhost:3000';

async function timed<T>(label: string, fn: () => Promise<T>): Promise<T> {
  const start = Date.now();
  try {
    const result = await fn();
    console.log(`  ✅ ${label} (${Date.now() - start}ms)`);
    return result;
  } catch (e) {
    console.log(`  ❌ ${label} (${Date.now() - start}ms)`);
    throw e;
  }
}

async function testProviders() {
  console.log('\n── Provider config ──');
  console.log('  LiteLLM configured:', isLiteLLMConfigured());
  console.log('  HF_API_KEY:', process.env.HF_API_KEY ? 'set' : 'missing');
  console.log('  GROQ_API_KEY:', process.env.GROQ_API_KEY ? 'set' : 'missing');
  console.log('  HF_EMBEDDING_MODEL:', process.env.HF_EMBEDDING_MODEL ?? 'BAAI/bge-m3 (default)');
  console.log('  Vector dimension:', getEffectiveVectorDimension());

  const err = getChatProviderConfigError();
  if (err) {
    console.log('  ❌ Chat config error:', err);
    return false;
  }
  console.log('  ✅ Chat provider OK');
  return true;
}

async function testChatModel(modelId: string) {
  const model = resolveLanguageModel(modelId);
  let text = '';
  const result = streamText({
    model,
    messages: [{ role: 'user', content: 'Say hi in 3 words.' }],
    maxTokens: 30,
  });
  for await (const chunk of result.textStream) text += chunk;
  console.log(`     → "${text.trim()}"`);
  if (!text.trim()) throw new Error('empty response');
}

async function testEmbeddings() {
  const model = getEmbeddingModel();
  const { embeddings } = await embedMany({
    model,
    values: ['test document chunk for embedding'],
  });
  if (!embeddings[0]?.length) throw new Error('empty embedding');
  console.log(`     → ${embeddings[0].length}-dim vector`);
}

async function testPublicChatApi() {
  const session = `test-${Date.now()}`;
  const res = await fetch(`${baseUrl}/api/public/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      slug,
      sessionToken: session,
      message: 'Hello — reply in one short sentence.',
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`HTTP ${res.status}: ${body.slice(0, 300)}`);
  }

  const body = await res.text();
  const preview = body.replace(/\n/g, ' ').slice(0, 120);
  console.log(`     → stream preview: ${preview}${body.length > 120 ? '…' : ''}`);
  if (body.length < 5) throw new Error('empty stream');
}

async function main() {
  console.log('🧪 AnveshAI backend smoke test\n');

  const configOk = await testProviders();
  if (!configOk) process.exit(1);

  const models = getAvailableModels().slice(0, 3).map((m) => m.id);
  console.log('\n── Chat models (first 3 available) ──');
  for (const id of models) {
    await timed(id, () => testChatModel(id));
  }

  await timed('Small model (ingest/summary)', async () => {
    const model = resolveSmallModel();
    let text = '';
    const r = streamText({
      model,
      messages: [{ role: 'user', content: 'Hi' }],
      maxTokens: 10,
    });
    for await (const c of r.textStream) text += c;
    console.log(`     → "${text.trim()}"`);
  });

  console.log('\n── Embeddings (HF router, not LiteLLM) ──');
  await timed('embedMany', testEmbeddings);

  if (testLiveChat) {
    console.log(`\n── Live API ${baseUrl}/api/public/chat (slug=${slug}) ──`);
    console.log('  (requires pnpm dev running)');
    await timed('POST /api/public/chat', testPublicChatApi);
  } else {
    console.log('\n💡 Full API test: pnpm test:backend -- --chat');
  }

  console.log('\n✅ Backend tests passed — safe to deploy.\n');
}

main().catch((e) => {
  console.error('\n❌', e instanceof Error ? e.message : e);
  process.exit(1);
});
