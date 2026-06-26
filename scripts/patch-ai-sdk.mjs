#!/usr/bin/env node
/**
 * Patches ai@4.3.x dist to work with @ai-sdk/groq@3 / @ai-sdk/google@3 /
 * @ai-sdk/openai@1.3+ provider SDKs.
 *
 * ── What changed in provider SDK v3 ─────────────────────────────────────────
 *
 *  1. New lifecycle chunk types are emitted:
 *       stream-start, text-start, text-end
 *     ai@4.3.13 throws "Unhandled chunk type: <X>" on them.
 *
 *  2. text-delta chunks changed their field name:
 *       OLD:  { type: "text-delta", textDelta: "..." }
 *       NEW:  { type: "text-delta", delta: "..." }
 *     ai@4.3.13 reads chunk.textDelta which is now undefined → crash.
 *
 * ── Patches applied ──────────────────────────────────────────────────────────
 *
 *  P1  Add case "stream-start" / "text-start" / "text-end": break;
 *      to the mergeIntoDataStream switch so they are silently skipped.
 *
 *  P2  Before the main chunk switch inside streamText, normalise
 *      text-delta chunks: if chunk.delta exists and chunk.textDelta does
 *      not, copy delta → textDelta so all existing code paths work.
 *
 *  P3  In the smoothStream buffer transform, use (chunk.textDelta ?? chunk.delta)
 *      so it works for both old and new provider formats.
 */

import { readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';

// ── Patch definitions ─────────────────────────────────────────────────────────

const PATCHES = [
  {
    name: 'P1: silence new lifecycle chunk types in mergeIntoDataStream',
    // After the stream-start case might already be there (partial old patch)
    // Use a single known landmark: the default throw line
    find:    '        default: {\n          const _exhaustiveCheck = chunkType;\n          throw new Error(`Unhandled chunk type: ${_exhaustiveCheck}`);\n        }',
    replace: '        case "stream-start":\n        case "text-start":\n        case "text-end":\n          break;\n        default: {\n          const _exhaustiveCheck = chunkType;\n          throw new Error(`Unhandled chunk type: ${_exhaustiveCheck}`);\n        }',
  },
  {
    name: 'P2: normalise delta→textDelta before main chunk switch',
    find:    'if (chunk.type === "text-delta" && chunk.textDelta.length === 0) {',
    replace: 'if (chunk.type === "text-delta" && chunk.delta !== undefined && chunk.textDelta === undefined) { chunk = { ...chunk, textDelta: chunk.delta }; }\n                  if (chunk.type === "text-delta" && (chunk.textDelta ?? "").length === 0) {',
  },
  {
    name: 'P3: normalise delta→textDelta in smoothStream buffer',
    find:    'buffer += chunk.textDelta;',
    replace: 'buffer += (chunk.textDelta ?? chunk.delta ?? "");',
  },
];

// ── Upgrade compat: remove the old partial stream-start-only patch if present ─
const OLD_PARTIAL_PATCHES = [
  {
    find: '        case "stream-start":\n          break;\n        default: {\n          const _exhaustiveCheck = chunkType;\n          throw new Error(`Unhandled chunk type: ${_exhaustiveCheck}`);\n        }',
    replace: '        default: {\n          const _exhaustiveCheck = chunkType;\n          throw new Error(`Unhandled chunk type: ${_exhaustiveCheck}`);\n        }',
  },
  {
    find: '        case "stream-start":\n        case "text-start":\n        case "text-end":\n        case "step-start":\n        case "step-finish":\n        case "reasoning-start":\n        case "reasoning-end":\n          break;\n        default: {\n          const _exhaustiveCheck = chunkType;\n          throw new Error(`Unhandled chunk type: ${_exhaustiveCheck}`);\n        }',
    replace: '        default: {\n          const _exhaustiveCheck = chunkType;\n          throw new Error(`Unhandled chunk type: ${_exhaustiveCheck}`);\n        }',
  },
];

const files = [
  'node_modules/ai/dist/index.js',
  'node_modules/ai/dist/index.mjs',
];

for (const rel of files) {
  const file = resolve(rel);
  let content;
  try {
    content = readFileSync(file, 'utf8');
  } catch (err) {
    console.error(`[patch-ai-sdk] Cannot read ${rel}:`, err.message);
    continue;
  }

  // First roll back any old partial patches so P1 lands cleanly
  for (const { find, replace } of OLD_PARTIAL_PATCHES) {
    if (content.includes(find)) {
      content = content.replace(find, replace);
    }
  }

  let anyChanged = false;
  for (const { name, find, replace } of PATCHES) {
    if (content.includes(replace)) {
      // Already applied
      continue;
    }
    if (!content.includes(find)) {
      console.log(`[patch-ai-sdk] ${name}: pattern not found in ${rel} (may be fixed upstream)`);
      continue;
    }
    content = content.replace(find, replace);
    console.log(`[patch-ai-sdk] ${name}: applied to ${rel}`);
    anyChanged = true;
  }

  if (anyChanged) {
    writeFileSync(file, content, 'utf8');
  } else {
    console.log(`[patch-ai-sdk] ${rel}: all patches already applied`);
  }
}
