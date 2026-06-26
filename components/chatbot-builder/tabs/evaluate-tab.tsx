'use client';

import { useState, useRef, useEffect } from 'react';
import type { DBChatbot } from '@/lib/db/schema';
import {
  Send,
  Bot,
  User,
  ThumbsUp,
  ThumbsDown,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Info,
  RotateCcw,
  Clipboard,
  ClipboardCheck,
  Zap,
  BookOpen,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { nanoid } from 'nanoid';

interface TestMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: Array<{ title: string; url: string }>;
  hadKnowledgeHit?: boolean;
  latencyMs?: number;
  rating?: 'good' | 'bad' | null;
  timestamp: Date;
}

const EVAL_PROMPTS = [
  { label: 'Summarize', prompt: 'Can you summarize the main topics covered in your knowledge base?' },
  { label: 'Unknown topic', prompt: 'What do you know about quantum computing?' },
  { label: 'Greeting', prompt: 'Hello! What can you help me with?' },
  { label: 'Detailed Q', prompt: 'Explain the most complex concept in your knowledge base in simple terms.' },
  { label: 'Off-topic', prompt: 'What is the capital of France?' },
];

interface Props {
  bot: DBChatbot;
}

export function EvaluateTab({ bot }: Props) {
  const [messages, setMessages] = useState<TestMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const sessionToken = useRef(`eval-${nanoid(16)}`);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Metrics
  const totalMessages = messages.filter((m) => m.role === 'assistant').length;
  const knowledgeHits = messages.filter((m) => m.hadKnowledgeHit).length;
  const goodRatings = messages.filter((m) => m.rating === 'good').length;
  const badRatings = messages.filter((m) => m.rating === 'bad').length;
  const avgLatency =
    messages.filter((m) => m.latencyMs).reduce((a, m) => a + (m.latencyMs ?? 0), 0) /
    (messages.filter((m) => m.latencyMs).length || 1);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;
    setInput('');
    setError(null);

    const userMsg: TestMessage = {
      id: nanoid(),
      role: 'user',
      content: trimmed,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    const start = Date.now();
    try {
      const res = await fetch('/api/public/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: bot.slug,
          sessionToken: sessionToken.current,
          message: trimmed,
        }),
      });

      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error ?? `HTTP ${res.status}`);
      }

      // Stream the response
      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let fullText = '';
      let sources: Array<{ title: string; url: string }> = [];
      let hadKnowledgeHit = false;

      const assistantId = nanoid();
      setMessages((prev) => [
        ...prev,
        {
          id: assistantId,
          role: 'assistant',
          content: '',
          timestamp: new Date(),
          rating: null,
        },
      ]);

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          // Parse AI SDK data stream format (0: text, 8: metadata)
          for (const line of chunk.split('\n')) {
            if (line.startsWith('0:')) {
              try {
                const text = JSON.parse(line.slice(2));
                fullText += text;
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantId ? { ...m, content: fullText } : m,
                  ),
                );
              } catch {}
            } else if (line.startsWith('8:')) {
              try {
                const meta = JSON.parse(line.slice(2));
                if (Array.isArray(meta)) {
                  for (const item of meta) {
                    if (item?.sources) sources = item.sources;
                    if (item?.hadKnowledgeHit !== undefined) hadKnowledgeHit = item.hadKnowledgeHit;
                  }
                }
              } catch {}
            }
          }
        }
      }

      const latencyMs = Date.now() - start;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? { ...m, content: fullText || '(empty response)', sources, hadKnowledgeHit, latencyMs }
            : m,
        ),
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to send message');
      setMessages((prev) => prev.filter((m) => m.role !== 'assistant' || m.content));
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  };

  const rate = (messageId: string, rating: 'good' | 'bad') => {
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, rating } : m)),
    );
  };

  const resetSession = () => {
    sessionToken.current = `eval-${nanoid(16)}`;
    setMessages([]);
    setError(null);
    inputRef.current?.focus();
  };

  const exportSession = async () => {
    const text = messages
      .map(
        (m) =>
          `[${m.role.toUpperCase()} ${m.timestamp.toLocaleTimeString()}]\n${m.content}\n${
            m.hadKnowledgeHit ? '✓ Knowledge hit' : ''
          }${m.latencyMs ? ` (${m.latencyMs}ms)` : ''}`,
      )
      .join('\n\n---\n\n');
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold flex items-center gap-2">
            <Zap className="w-4 h-4 text-indigo-500" />
            Evaluate Chatbot
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Test your chatbot exactly as students will see it. Inspect sources, rate answers, and spot gaps.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={exportSession} disabled={messages.length === 0}>
            {copied ? <ClipboardCheck className="w-4 h-4 mr-1.5" /> : <Clipboard className="w-4 h-4 mr-1.5" />}
            {copied ? 'Copied!' : 'Export'}
          </Button>
          <Button variant="outline" size="sm" onClick={resetSession}>
            <RotateCcw className="w-4 h-4 mr-1.5" /> New Session
          </Button>
        </div>
      </div>

      {/* Metrics bar */}
      {totalMessages > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <MetricCard
            label="Responses"
            value={totalMessages}
            icon={<Bot className="w-4 h-4 text-indigo-400" />}
          />
          <MetricCard
            label="Knowledge Hits"
            value={`${knowledgeHits}/${totalMessages}`}
            sub={`${Math.round((knowledgeHits / Math.max(totalMessages, 1)) * 100)}%`}
            icon={<BookOpen className="w-4 h-4 text-green-500" />}
            highlight={knowledgeHits / Math.max(totalMessages, 1) > 0.5}
          />
          <MetricCard
            label="Good Ratings"
            value={goodRatings}
            sub={badRatings > 0 ? `${badRatings} bad` : undefined}
            icon={<ThumbsUp className="w-4 h-4 text-emerald-500" />}
          />
          <MetricCard
            label="Avg Latency"
            value={`${Math.round(avgLatency)}ms`}
            icon={<Zap className="w-4 h-4 text-amber-400" />}
          />
        </div>
      )}

      {/* Quick test prompts */}
      <div className="flex flex-wrap gap-2">
        {EVAL_PROMPTS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => send(p.prompt)}
            disabled={isLoading}
            className="px-3 py-1.5 rounded-full border text-xs font-medium hover:bg-muted hover:border-indigo-300 transition-colors disabled:opacity-40"
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Chat window */}
      <div className="rounded-xl border overflow-hidden flex flex-col" style={{ height: '420px' }}>
        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-muted/10">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground text-center">
              <Bot className="w-10 h-10 mb-3 opacity-30" />
              <p className="text-sm font-medium">Send a message to start evaluating</p>
              <p className="text-xs mt-1">Use the quick prompts above or type your own</p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  'flex gap-3',
                  msg.role === 'user' ? 'justify-end' : 'justify-start',
                )}
              >
                {msg.role === 'assistant' && (
                  <div className="w-7 h-7 rounded-full bg-indigo-100 flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-4 h-4 text-indigo-600" />
                  </div>
                )}
                <div
                  className={cn(
                    'max-w-[80%] rounded-2xl px-4 py-2.5 text-sm',
                    msg.role === 'user'
                      ? 'bg-indigo-600 text-white rounded-br-sm'
                      : 'bg-card border rounded-bl-sm',
                  )}
                >
                  <p className="whitespace-pre-wrap leading-relaxed">
                    {msg.content}
                    {isLoading && msg.role === 'assistant' && !msg.content && (
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <Loader2 className="w-3 h-3 animate-spin" />
                      </span>
                    )}
                  </p>

                  {/* Metadata row */}
                  {msg.role === 'assistant' && msg.content && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      {msg.hadKnowledgeHit ? (
                        <span className="inline-flex items-center gap-0.5 text-green-600">
                          <CheckCircle2 className="w-3 h-3" /> Knowledge hit
                        </span>
                      ) : msg.hadKnowledgeHit === false ? (
                        <span className="inline-flex items-center gap-0.5 text-amber-600">
                          <AlertCircle className="w-3 h-3" /> No match found
                        </span>
                      ) : null}
                      {msg.latencyMs && (
                        <span className="text-muted-foreground">{msg.latencyMs}ms</span>
                      )}
                      {msg.sources && msg.sources.length > 0 && (
                        <details className="inline">
                          <summary className="cursor-pointer text-indigo-500 hover:underline">
                            {msg.sources.length} source{msg.sources.length !== 1 ? 's' : ''}
                          </summary>
                          <ul className="mt-1 space-y-0.5 not-italic list-none">
                            {msg.sources.map((s) => (
                              <li key={s.url}>
                                <a
                                  href={s.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-indigo-400 hover:underline truncate max-w-xs block"
                                >
                                  {s.title || s.url}
                                </a>
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                      {/* Rating buttons */}
                      <div className="ml-auto flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => rate(msg.id, 'good')}
                          className={cn(
                            'p-0.5 rounded transition-colors',
                            msg.rating === 'good'
                              ? 'text-green-600'
                              : 'text-muted-foreground hover:text-green-600',
                          )}
                          title="Good response"
                        >
                          <ThumbsUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => rate(msg.id, 'bad')}
                          className={cn(
                            'p-0.5 rounded transition-colors',
                            msg.rating === 'bad'
                              ? 'text-red-500'
                              : 'text-muted-foreground hover:text-red-500',
                          )}
                          title="Bad response"
                        >
                          <ThumbsDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                {msg.role === 'user' && (
                  <div className="w-7 h-7 rounded-full bg-indigo-600 flex items-center justify-center shrink-0 mt-0.5">
                    <User className="w-4 h-4 text-white" />
                  </div>
                )}
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>

        {/* Error */}
        {error && (
          <div className="px-4 py-2 bg-red-50 border-t border-red-100 text-sm text-red-600 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {/* Input */}
        <div className="border-t p-3 bg-background flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && send(input)}
            placeholder={`Ask ${bot.name} something…`}
            disabled={isLoading}
            className="flex-1 px-3 py-2 rounded-lg border bg-muted/30 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50"
          />
          <Button
            size="sm"
            onClick={() => send(input)}
            disabled={!input.trim() || isLoading}
            className="shrink-0"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </Button>
        </div>
      </div>

      {/* Evaluation tips */}
      <div className="rounded-xl border bg-muted/20 p-4">
        <h3 className="text-sm font-semibold flex items-center gap-2 mb-2">
          <Info className="w-4 h-4 text-indigo-500" /> Evaluation Tips
        </h3>
        <ul className="text-xs text-muted-foreground space-y-1.5 list-none">
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-green-500 mt-0.5 shrink-0" />
            <span><strong>Knowledge Hit</strong> — the model found relevant content in your uploaded files. No hit means the question falls outside your knowledge base.</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-green-500 mt-0.5 shrink-0" />
            <span><strong>Sources</strong> — expand to see which specific files or pages were cited. Low-quality sources? Remove or replace them.</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-green-500 mt-0.5 shrink-0" />
            <span><strong>Off-topic test</strong> — ask something unrelated to your course. The bot should say it doesn't know, not hallucinate.</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-green-500 mt-0.5 shrink-0" />
            <span><strong>Low hit rate?</strong> — try uploading more files, crawling your course website, or adjusting the system prompt in Settings.</span>
          </li>
        </ul>
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  sub,
  icon,
  highlight,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ReactNode;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        'rounded-xl border p-3 flex items-center gap-3',
        highlight && 'border-green-300 bg-green-50/50 dark:bg-green-900/10',
      )}
    >
      <div className="shrink-0">{icon}</div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-lg font-semibold leading-tight">{value}</p>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </div>
    </div>
  );
}
