'use client';

import { useEffect, useState } from 'react';
import type { DBStudentSession, DBStudentMessage } from '@/lib/db/schema';
import { formatDistanceToNow } from 'date-fns';
import { MessageSquare, ChevronRight, ThumbsUp, ThumbsDown, X } from 'lucide-react';

export function ConversationsTab({ botId }: { botId: string }) {
  const [sessions, setSessions] = useState<DBStudentSession[]>([]);
  const [selectedSession, setSelectedSession] = useState<DBStudentSession | null>(null);
  const [messages, setMessages] = useState<DBStudentMessage[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);

  useEffect(() => {
    fetch(`/api/chatbot/${botId}/conversations`)
      .then((r) => r.json())
      .then((data) => setSessions(Array.isArray(data) ? data : []))
      .finally(() => setLoadingSessions(false));
  }, [botId]);

  const openSession = async (session: DBStudentSession) => {
    setSelectedSession(session);
    setLoadingMessages(true);
    const data = await fetch(
      `/api/chatbot/${botId}/conversations?sessionId=${session.id}`,
    ).then((r) => r.json());
    setMessages(Array.isArray(data) ? data : []);
    setLoadingMessages(false);
  };

  if (loadingSessions) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (sessions.length === 0) {
    return (
      <div className="py-12 text-center">
        <MessageSquare className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
        <p className="text-sm text-muted-foreground">No student conversations yet.</p>
        <p className="text-xs text-muted-foreground mt-1">
          Share your chatbot link with students to get started.
        </p>
      </div>
    );
  }

  return (
    <div>
      {/* Session list */}
      {!selectedSession && (
        <div className="space-y-2">
          {sessions.map((s) => (
            <button
              key={s.id}
              onClick={() => openSession(s)}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-lg border hover:bg-muted/50 transition-colors text-left"
            >
              <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center text-sm font-semibold flex-shrink-0">
                {s.sessionToken.slice(0, 2).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">
                  Session {s.sessionToken.slice(0, 8)}…
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Last active {formatDistanceToNow(new Date(s.lastActiveAt), { addSuffix: true })}
                  {(s.metadata as { lang?: string })?.lang && (
                    <> · {(s.metadata as { lang?: string }).lang}</>
                  )}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            </button>
          ))}
        </div>
      )}

      {/* Message view */}
      {selectedSession && (
        <div>
          <div className="flex items-center gap-2 mb-4">
            <button
              onClick={() => { setSelectedSession(null); setMessages([]); }}
              className="p-1.5 rounded-lg hover:bg-muted transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
            <h3 className="text-sm font-medium">
              Session {selectedSession.sessionToken.slice(0, 8)}…
            </h3>
            <span className="text-xs text-muted-foreground">
              {formatDistanceToNow(new Date(selectedSession.createdAt), { addSuffix: true })}
            </span>
          </div>

          {loadingMessages ? (
            <div className="flex items-center justify-center py-8">
              <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <div className="space-y-3">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[75%] px-4 py-2.5 rounded-xl text-sm ${
                      m.role === 'user'
                        ? 'bg-indigo-600 text-white rounded-tr-sm'
                        : 'bg-muted rounded-tl-sm'
                    }`}
                  >
                    <p className="leading-relaxed whitespace-pre-wrap">{m.content}</p>
                    {m.role === 'assistant' && (
                      <div className="flex items-center gap-1.5 mt-1.5 text-xs text-muted-foreground">
                        {m.hadKnowledgeBaseHit ? (
                          <span className="text-green-600">✓ From knowledge base</span>
                        ) : (
                          <span className="text-amber-600">⚠ No KB match</span>
                        )}
                        {m.isHelpful === true && (
                          <ThumbsUp className="w-3 h-3 text-green-500" />
                        )}
                        {m.isHelpful === false && (
                          <ThumbsDown className="w-3 h-3 text-red-500" />
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
