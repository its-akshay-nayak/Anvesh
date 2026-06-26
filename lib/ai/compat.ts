/**
 * lib/ai/compat.ts
 *
 * Compatibility adapter: makes @ai-sdk/*@4.x provider SDKs work with ai@4.3.x.
 *
 * Provider SDK v4 (groq, google, openai) introduced a new streaming protocol:
 *
 *  OLD (v1/v2 — what ai@4.3.x expects)           NEW (v4 — what providers emit)
 *  ─────────────────────────────────────────────────────────────────────────────
 *  { type: "text-delta", textDelta: "…" }     →   { type: "text-start" }
 *                                                  { type: "text-delta", delta: "…" }
 *                                                  { type: "text-end" }
 *  (no stream-start)                          →   { type: "stream-start" }
 *  { finishReason: "stop" }                   →   { finishReason: { unified:"stop", raw:"stop" } }
 *  { usage: { promptTokens, completionTokens }}→   { usage: { inputTokens:{total}, outputTokens:{total} } }
 *
 * adaptModel() wraps any LanguageModelV1 and normalises the stream so
 * every chunk conforms to the shape ai@4.3.x processes correctly.
 *
 * This adapter is permanent, free, and lives in source code.
 * Once `ai` is upgraded to v5+ (natively handles the new protocol),
 * remove the adaptModel() call in providers.ts — nothing else changes.
 */

import type { LanguageModelV1, LanguageModelV1StreamPart } from '@ai-sdk/provider';

type ObjectGenerationMode = 'json' | 'tool';

/** v3 provider models expose methods on the prototype — spread would drop them. */
type AdaptableModel = {
  provider: string;
  modelId: string;
  supportsUrl?: LanguageModelV1['supportsUrl'];
  supportsImageUrls?: boolean;
  defaultObjectGenerationMode?: ObjectGenerationMode;
  doGenerate: LanguageModelV1['doGenerate'];
  doStream: LanguageModelV1['doStream'];
};

export function adaptModel(model: AdaptableModel | Record<string, unknown>): LanguageModelV1 {
  const m = model as AdaptableModel;
  return {
    provider: m.provider,
    modelId: m.modelId,
    supportsUrl: m.supportsUrl,
    supportsImageUrls: m.supportsImageUrls,
    // v3 providers omit this; ai@4.3.x generateObject requires it.
    defaultObjectGenerationMode:
      m.defaultObjectGenerationMode ?? ('json' as ObjectGenerationMode),
    // Declare as v1 so ai@4.3.x's spec-version guard passes.
    specificationVersion: 'v1',
    doGenerate: async (options) => {
      const result = await m.doGenerate(options);
      return normaliseGenerateResult(result as Record<string, unknown>) as Awaited<
        ReturnType<LanguageModelV1['doGenerate']>
      >;
    },
    doStream: async (options) => {
      const result = await m.doStream(options);
      return { ...result, stream: normaliseStream(result.stream) };
    },
  };
}

// ─── Internal ─────────────────────────────────────────────────────────────────

type AnyChunk = LanguageModelV1StreamPart & Record<string, unknown>;

function normaliseStream(
  stream: ReadableStream<LanguageModelV1StreamPart>,
): ReadableStream<LanguageModelV1StreamPart> {
  return stream.pipeThrough(
    new TransformStream<LanguageModelV1StreamPart, LanguageModelV1StreamPart>({
      transform(raw, controller) {
        const chunk = raw as AnyChunk;
        const type = chunk.type as string;

        // ── Drop v3/v4 lifecycle events that ai@4.3.x doesn't know about ────
        // text lifecycle: text-start / text-end
        // reasoning lifecycle: reasoning-start / reasoning-end / reasoning-signature
        // stream lifecycle: stream-start
        if (
          type === 'stream-start' ||
          type === 'text-start' ||
          type === 'text-end' ||
          type === 'reasoning-start' ||
          type === 'reasoning-end' ||
          type === 'reasoning-signature'
        ) {
          return;
        }

        // ── text-delta: v3/v4 renamed textDelta → delta ────────────────────
        if (type === 'text-delta' && chunk.delta !== undefined && chunk.textDelta === undefined) {
          controller.enqueue({ ...chunk, textDelta: chunk.delta } as LanguageModelV1StreamPart);
          return;
        }

        // ── reasoning-delta: v3/v4 renamed textDelta → delta ───────────────
        // Map to the old "reasoning" chunk type that ai@4.3.x understands
        if (type === 'reasoning-delta') {
          controller.enqueue({
            type: 'reasoning',
            textDelta: (chunk.delta as string | undefined) ?? (chunk.textDelta as string | undefined) ?? '',
          } as unknown as LanguageModelV1StreamPart);
          return;
        }

        // ── finish: normalise finishReason (obj → string) and usage ─────────
        if (type === 'finish') {
          const fr = chunk.finishReason;
          const normalisedFinishReason =
            fr && typeof fr === 'object' && !Array.isArray(fr)
              ? ((fr as { unified?: string }).unified ?? 'stop')
              : (fr as string | undefined) ?? 'stop';

          const usage = chunk.usage as Record<string, unknown> | undefined;
          let normalisedUsage = usage;
          if (usage && ('inputTokens' in usage || 'outputTokens' in usage)) {
            const inp = usage.inputTokens as { total?: number } | number | undefined;
            const out = usage.outputTokens as { total?: number } | number | undefined;
            normalisedUsage = {
              promptTokens: typeof inp === 'number' ? inp : inp?.total ?? 0,
              completionTokens: typeof out === 'number' ? out : out?.total ?? 0,
            };
          }

          controller.enqueue({
            ...chunk,
            finishReason: normalisedFinishReason,
            ...(normalisedUsage !== undefined ? { usage: normalisedUsage } : {}),
          } as LanguageModelV1StreamPart);
          return;
        }

        // Pass everything else through unchanged
        controller.enqueue(raw);
      },
    }),
  );
}

function normaliseGenerateResult(result: Record<string, unknown>): Record<string, unknown> {
  let text = result.text as string | undefined;
  const content = result.content as
    | Array<{ type: string; text?: string; toolCallId?: string; toolName?: string; input?: unknown }>
    | undefined;

  // v3 providers return text inside content[] — ai@4.3.x expects top-level .text
  if (!text && Array.isArray(content)) {
    text = content
      .filter((part) => part.type === 'text')
      .map((part) => part.text ?? '')
      .join('');
  }

  // v3 tool results live in content[] — ai@4.3.x expects .toolCalls
  let toolCalls = result.toolCalls;
  if (!toolCalls && Array.isArray(content)) {
    const toolParts = content.filter((part) => part.type === 'tool-call');
    if (toolParts.length > 0) {
      toolCalls = toolParts.map((part, i) => ({
        toolCallType: 'function',
        toolCallId: part.toolCallId ?? `call_${i}`,
        toolName: part.toolName ?? 'json',
        args:
          typeof part.input === 'string'
            ? part.input
            : JSON.stringify(part.input ?? {}),
      }));
    }
  }

  const fr = result.finishReason;
  const finishReason =
    fr && typeof fr === 'object' && !Array.isArray(fr)
      ? ((fr as { unified?: string }).unified ?? 'stop')
      : ((fr as string | undefined) ?? 'stop');

  const usage = result.usage as Record<string, unknown> | undefined;
  let normalisedUsage = usage;
  if (usage && ('inputTokens' in usage || 'outputTokens' in usage)) {
    const inp = usage.inputTokens as { total?: number } | number | undefined;
    const out = usage.outputTokens as { total?: number } | number | undefined;
    normalisedUsage = {
      promptTokens: typeof inp === 'number' ? inp : (inp?.total ?? 0),
      completionTokens: typeof out === 'number' ? out : (out?.total ?? 0),
    };
  }

  return {
    ...result,
    ...(text !== undefined ? { text } : {}),
    ...(toolCalls !== undefined ? { toolCalls } : {}),
    finishReason,
    ...(normalisedUsage !== undefined ? { usage: normalisedUsage } : {}),
  };
}
