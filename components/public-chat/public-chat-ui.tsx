'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useChat } from '@ai-sdk/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { nanoid } from 'nanoid';
import { ThumbsUp, ThumbsDown, Send, BookOpen, Sparkles, ShieldCheck } from 'lucide-react';

interface Source {
  id: string;
  url: string;
  title: string;
}

interface PublicChatUIProps {
  slug: string;
  name: string;
  description?: string;
  avatarEmoji: string;
  welcomeMessage: string;
  themeColor: string;
  conversationStarters: string[];
  isEmbed?: boolean;
  /** Additional system prompt suffix injected from study-mode preferences */
  studySystemSuffix?: string;
}

function getSessionToken(): string {
  const key = 'edu_session_token';
  let token = '';
  try {
    token = localStorage.getItem(key) ?? '';
    if (!token) {
      token = nanoid(24);
      localStorage.setItem(key, token);
    }
  } catch {
    token = nanoid(24);
  }
  return token;
}

function hexToRgb(hex: string) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? `${Number.parseInt(result[1], 16)}, ${Number.parseInt(result[2], 16)}, ${Number.parseInt(result[3], 16)}`
    : '99, 102, 241';
}

export function PublicChatUI({
  slug,
  name,
  avatarEmoji,
  welcomeMessage,
  themeColor,
  conversationStarters,
  isEmbed = false,
  studySystemSuffix,
}: PublicChatUIProps) {
  const [sessionToken] = useState(getSessionToken);
  const [ratings, setRatings] = useState<Record<string, boolean | null>>({});
  const [sourcesMap, setSourcesMap] = useState<Record<string, Source[]>>({});
  const [inputValue, setInputValue] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const currentAssistantId = useRef<string | null>(null);
  const pendingSources = useRef<Source[]>([]);
  const rgb = hexToRgb(themeColor);

  const { messages, append, isLoading, data } = useChat({
    api: '/api/public/chat',
    id: `public-${slug}-${sessionToken}`,
    body: {
      slug,
      sessionToken,
      studySystemSuffix,
    },
    onFinish: (message) => {
      const aid = currentAssistantId.current;
      if (aid && pendingSources.current.length > 0) {
        setSourcesMap((prev) => ({
          ...prev,
          [aid]: [...pendingSources.current],
        }));
      }
      currentAssistantId.current = message.id;
      pendingSources.current = [];
    },
  });

  // Collect sources from data stream
  useEffect(() => {
    if (!data) return;
    for (const item of data as unknown[]) {
      if (
        item &&
        typeof item === 'object' &&
        'type' in item &&
        (item as { type: string }).type === 'source'
      ) {
        const src = item as { type: string; source: Source };
        pendingSources.current.push(src.source);
      }
    }
  }, [data]);

  // Set current assistant message id when loading starts
  useEffect(() => {
    const lastMsg = messages[messages.length - 1];
    if (lastMsg?.role === 'assistant') {
      currentAssistantId.current = lastMsg.id;
    }
  }, [messages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSend = useCallback(
    (text?: string) => {
      const content = text ?? inputValue.trim();
      if (!content || isLoading) return;
      setInputValue('');
      pendingSources.current = [];
      append({ role: 'user', content });
    },
    [inputValue, isLoading, append],
  );

  const handleRate = async (messageId: string, isHelpful: boolean) => {
    setRatings((prev) => ({ ...prev, [messageId]: isHelpful }));
    await fetch(`/api/public/message/${messageId}/rate`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isHelpful }),
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const showStarters = messages.length === 0 && conversationStarters.length > 0;

  return (
    <div
      className="flex flex-col h-screen bg-background text-foreground"
      style={{ '--theme': `rgb(${rgb})`, '--theme-rgb': rgb } as React.CSSProperties}
    >
      {/* Header */}
      <header
        className="flex items-center gap-3 px-4 py-3 border-b shadow-sm"
        style={{ borderColor: `rgba(${rgb}, 0.2)` }}
      >
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center text-xl flex-shrink-0"
          style={{ background: `rgba(${rgb}, 0.15)` }}
        >
          {avatarEmoji}
        </div>
        <div className="min-w-0">
          <h1 className="font-semibold text-base truncate">{name}</h1>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <span
              className="w-1.5 h-1.5 rounded-full inline-block"
              style={{ background: `rgb(${rgb})` }}
            />
            Online
          </div>
        </div>
        {!isEmbed && (
          <div className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
            <BookOpen className="w-3.5 h-3.5" />
            Powered by EduAI
          </div>
        )}
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {/* Welcome bubble */}
        {messages.length === 0 && (
          <div className="flex items-start gap-3">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-base flex-shrink-0 mt-0.5"
              style={{ background: `rgba(${rgb}, 0.15)` }}
            >
              {avatarEmoji}
            </div>
            <div
              className="rounded-2xl rounded-tl-sm px-4 py-3 max-w-[80%] text-sm leading-relaxed"
              style={{
                background: `rgba(${rgb}, 0.08)`,
                border: `1px solid rgba(${rgb}, 0.15)`,
              }}
            >
              {welcomeMessage}
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex items-start gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
          >
            {msg.role === 'assistant' && (
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-base flex-shrink-0 mt-0.5"
                style={{ background: `rgba(${rgb}, 0.15)` }}
              >
                {avatarEmoji}
              </div>
            )}
            <div
              className={`flex flex-col gap-1.5 max-w-[80%] ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`rounded-2xl px-4 py-3 text-sm leading-relaxed prose prose-sm max-w-none ${
                  msg.role === 'user'
                    ? 'rounded-tr-sm text-white'
                    : 'rounded-tl-sm'
                }`}
                style={
                  msg.role === 'user'
                    ? { background: `rgb(${rgb})` }
                    : {
                        background: `rgba(${rgb}, 0.08)`,
                        border: `1px solid rgba(${rgb}, 0.15)`,
                      }
                }
              >
                {msg.role === 'user' ? (
                  <span className="text-white">{msg.content}</span>
                ) : (
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {msg.content}
                  </ReactMarkdown>
                )}
              </div>

              {/* Sources */}
              {msg.role === 'assistant' && sourcesMap[msg.id]?.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-0.5">
                  {sourcesMap[msg.id].map((src) => (
                    <a
                      key={src.id}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border transition-colors hover:opacity-80"
                      style={{
                        color: `rgb(${rgb})`,
                        borderColor: `rgba(${rgb}, 0.3)`,
                        background: `rgba(${rgb}, 0.06)`,
                      }}
                    >
                      <BookOpen className="w-3 h-3" />
                      {src.title || 'Source'}
                    </a>
                  ))}
                </div>
              )}

              {/* Rating buttons */}
              {msg.role === 'assistant' && (
                <div className="flex items-center gap-1 mt-0.5">
                  <button
                    type="button"
                    onClick={() => handleRate(msg.id, true)}
                    className={`p-1 rounded-full transition-colors ${
                      ratings[msg.id] === true
                        ? 'text-green-500'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                    title="Helpful"
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRate(msg.id, false)}
                    className={`p-1 rounded-full transition-colors ${
                      ratings[msg.id] === false
                        ? 'text-red-500'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                    title="Not helpful"
                  >
                    <ThumbsDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}

        {/* Typing indicator */}
        {isLoading && (
          <div className="flex items-start gap-3">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-base flex-shrink-0 mt-0.5"
              style={{ background: `rgba(${rgb}, 0.15)` }}
            >
              {avatarEmoji}
            </div>
            <div
              className="rounded-2xl rounded-tl-sm px-4 py-3"
              style={{
                background: `rgba(${rgb}, 0.08)`,
                border: `1px solid rgba(${rgb}, 0.15)`,
              }}
            >
              <span className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="w-1.5 h-1.5 rounded-full animate-bounce"
                    style={{
                      background: `rgb(${rgb})`,
                      animationDelay: `${i * 150}ms`,
                    }}
                  />
                ))}
              </span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Conversation starters */}
      {showStarters && (
        <div className="px-4 pb-2">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            Suggested questions
          </div>
          <div className="flex flex-wrap gap-2">
            {conversationStarters.map((starter) => (
              <button
                key={starter}
                type="button"
                onClick={() => handleSend(starter)}
                className="px-3 py-1.5 rounded-full text-xs border transition-all hover:shadow-sm active:scale-95"
                style={{
                  borderColor: `rgba(${rgb}, 0.3)`,
                  color: `rgb(${rgb})`,
                  background: `rgba(${rgb}, 0.06)`,
                }}
              >
                {starter}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input */}
      <div className="border-t px-4 py-3" style={{ borderColor: `rgba(${rgb}, 0.15)` }}>
        <div
          className="flex items-end gap-2 rounded-2xl border px-4 py-2.5 focus-within:ring-2 transition-all"
          style={{
            borderColor: `rgba(${rgb}, 0.3)`,
            '--tw-ring-color': `rgba(${rgb}, 0.2)`,
          } as React.CSSProperties}
        >
          <textarea
            ref={inputRef}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question..."
            rows={1}
            className="flex-1 resize-none bg-transparent outline-none text-sm leading-relaxed max-h-32 placeholder:text-muted-foreground"
            style={{ scrollbarWidth: 'none' }}
          />
          <button
            type="button"
            onClick={() => handleSend()}
            disabled={!inputValue.trim() || isLoading}
            className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90 active:scale-95"
            style={{ background: `rgb(${rgb})` }}
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
        <p className="text-center text-xs text-muted-foreground mt-2 flex items-center justify-center gap-1">
          <ShieldCheck className="w-3 h-3 flex-shrink-0" />
          Your conversation is private and never used to train AI models.
          AI can make mistakes — verify important information.
        </p>
      </div>
    </div>
  );
}
