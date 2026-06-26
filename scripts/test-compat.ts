import { groq } from '@ai-sdk/groq';
import { google } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import { streamText } from 'ai';
import { adaptModel } from '../lib/ai/compat';
import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function testProvider(name: string, modelFn: () => ReturnType<typeof adaptModel>) {
  console.log(`\n[${name}] Testing streamText pipeline...`);
  try {
    const result = streamText({
      model: modelFn() as any,
      messages: [{ role: 'user', content: 'What is 2+2? One sentence.' }],
      temperature: 0.3,
      maxTokens: 50,
    });
    let text = '';
    for await (const chunk of result.textStream) {
      text += chunk;
      process.stdout.write(chunk);
    }
    console.log(`\n[${name}] ${text.length > 0 ? '✅ SUCCESS (' + text.length + ' chars)' : '❌ FAIL — empty'}`);
    return text.length > 0;
  } catch (e: any) {
    console.log(`\n[${name}] ❌ ERROR: ${e.message?.slice(0, 150)}`);
    return false;
  }
}

async function main() {
  let ok = 0; let total = 0;

  if (process.env.GROQ_API_KEY) {
    total++;
    if (await testProvider('GROQ', () => adaptModel(groq('llama-3.3-70b-versatile')))) ok++;
  }

  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    total++;
    if (await testProvider('GOOGLE', () => adaptModel(google('gemini-2.5-flash')))) ok++;
  }

  if (process.env.OPENROUTER_API_KEY) {
    total++;
    const or = createOpenAI({ baseURL: 'https://openrouter.ai/api/v1', apiKey: process.env.OPENROUTER_API_KEY! });
    if (await testProvider('OPENROUTER', () => adaptModel(or('meta-llama/llama-4-scout:free')))) ok++;
  }

  console.log(`\n============================`);
  console.log(`Results: ${ok}/${total} providers responding`);
  if (ok > 0) console.log('✅ Chat responses WILL work in the app');
  else console.log('❌ No providers available — check API keys in .env.local');
  console.log(`============================`);
}

main().catch(e => { console.error('Fatal:', e.message); process.exit(1); });
