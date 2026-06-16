'use client';

import { useState } from 'react';
import type { DBChatbot } from '@/lib/db/schema';
import { Sparkles, Download, RotateCcw, CheckCircle, XCircle, Loader2 } from 'lucide-react';

interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface Flashcard {
  term: string;
  definition: string;
}

export function ToolsTab({ bot }: { bot: DBChatbot }) {
  const [quiz, setQuiz] = useState<QuizQuestion[] | null>(null);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizError, setQuizError] = useState('');
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);

  const [flashcards, setFlashcards] = useState<Flashcard[] | null>(null);
  const [flashLoading, setFlashLoading] = useState(false);
  const [flashError, setFlashError] = useState('');
  const [flipped, setFlipped] = useState<Record<number, boolean>>({});

  const generateQuiz = async () => {
    setQuizLoading(true);
    setQuizError('');
    setQuiz(null);
    setSelectedAnswers({});
    setSubmitted(false);
    try {
      const res = await fetch(`/api/chatbot/${bot.id}/quiz`, { method: 'POST' });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setQuizError(d.error ?? 'Failed to generate quiz');
        return;
      }
      const data = await res.json();
      setQuiz(data.questions);
    } catch {
      setQuizError('Network error. Please try again.');
    } finally {
      setQuizLoading(false);
    }
  };

  const generateFlashcards = async () => {
    setFlashLoading(true);
    setFlashError('');
    setFlashcards(null);
    setFlipped({});
    try {
      const res = await fetch(`/api/chatbot/${bot.id}/flashcards`, { method: 'POST' });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setFlashError(d.error ?? 'Failed to generate flashcards');
        return;
      }
      const data = await res.json();
      setFlashcards(data.flashcards);
    } catch {
      setFlashError('Network error. Please try again.');
    } finally {
      setFlashLoading(false);
    }
  };

  const downloadFlashcards = () => {
    const a = document.createElement('a');
    a.href = `/api/chatbot/${bot.id}/flashcards?format=csv`;
    a.download = `${bot.slug}-flashcards.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const score = quiz
    ? quiz.filter((q, i) => selectedAnswers[i] === q.correctIndex).length
    : 0;

  return (
    <div className="space-y-8">
      {/* Quiz generator */}
      <div className="border rounded-xl p-5">
        <div className="flex items-start justify-between mb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Sparkles className="w-4 h-4 text-indigo-500" />
              <h3 className="font-semibold">Quiz Generator</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              Auto-generate multiple-choice questions from your course materials.
            </p>
          </div>
          <button
            type="button"
            onClick={generateQuiz}
            disabled={quizLoading}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 transition-colors flex-shrink-0"
          >
            {quizLoading ? (
              <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Generating…</>
            ) : quiz ? (
              <><RotateCcw className="w-3.5 h-3.5" /> Regenerate</>
            ) : (
              <><Sparkles className="w-3.5 h-3.5" /> Generate Quiz</>
            )}
          </button>
        </div>

        {quizError && (
          <div className="px-4 py-2 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm mb-4">
            {quizError}
          </div>
        )}

        {quiz && (
          <div className="space-y-4">
            {quiz.map((q, qi) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: quiz questions are positional
              <div key={qi} className="border rounded-lg p-4">
                <p className="text-sm font-medium mb-3">
                  {qi + 1}. {q.question}
                </p>
                <div className="space-y-2">
                  {q.options.map((opt, oi) => {
                    const selected = selectedAnswers[qi] === oi;
                    const isCorrect = oi === q.correctIndex;
                    const showResult = submitted;

                    return (
                      <button
                        // biome-ignore lint/suspicious/noArrayIndexKey: options are positional
                        key={oi}
                        type="button"
                        onClick={() => !submitted && setSelectedAnswers((p) => ({ ...p, [qi]: oi }))}
                        className={`w-full text-left px-3 py-2 rounded-lg text-sm border transition-colors ${
                          showResult
                            ? isCorrect
                              ? 'bg-green-50 border-green-300 text-green-800'
                              : selected
                              ? 'bg-red-50 border-red-300 text-red-800'
                              : 'border-gray-200 text-muted-foreground'
                            : selected
                            ? 'bg-indigo-50 border-indigo-300 text-indigo-800'
                            : 'border-gray-200 hover:border-indigo-200 hover:bg-muted/50'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          {showResult && isCorrect && <CheckCircle className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />}
                          {showResult && selected && !isCorrect && <XCircle className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />}
                          {opt}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {submitted && (
                  <p className="mt-2 text-xs text-muted-foreground bg-muted px-3 py-2 rounded-lg">
                    {q.explanation}
                  </p>
                )}
              </div>
            ))}

            {!submitted ? (
              <button
                type="button"
                onClick={() => setSubmitted(true)}
                disabled={Object.keys(selectedAnswers).length < quiz.length}
                className="w-full py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-40 transition-colors"
              >
                Submit Answers
              </button>
            ) : (
              <div className="text-center py-3">
                <p className="text-lg font-bold">
                  Score: {score}/{quiz.length}
                </p>
                <p className="text-sm text-muted-foreground">
                  {score === quiz.length ? '🎉 Perfect score!' : score >= quiz.length * 0.7 ? '✅ Great job!' : '📚 Keep studying!'}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Flashcard generator */}
      <div className="border rounded-xl p-5">
        <div className="flex items-start justify-between mb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Sparkles className="w-4 h-4 text-purple-500" />
              <h3 className="font-semibold">Flashcard Generator</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              Generate term/definition flashcards from course materials. Export as CSV for Anki.
            </p>
          </div>
          <div className="flex gap-2 flex-shrink-0">
            {flashcards && (
              <button
                type="button"
                onClick={downloadFlashcards}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm hover:bg-muted transition-colors"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
            )}
            <button
              type="button"
              onClick={generateFlashcards}
              disabled={flashLoading}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-purple-600 text-white text-sm font-medium hover:bg-purple-700 disabled:opacity-60 transition-colors"
            >
              {flashLoading ? (
                <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Generating…</>
              ) : flashcards ? (
                <><RotateCcw className="w-3.5 h-3.5" /> Regenerate</>
              ) : (
                <><Sparkles className="w-3.5 h-3.5" /> Generate Cards</>
              )}
            </button>
          </div>
        </div>

        {flashError && (
          <div className="px-4 py-2 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm mb-4">
            {flashError}
          </div>
        )}

        {flashcards && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {flashcards.map((card, i) => (
              <button
                // biome-ignore lint/suspicious/noArrayIndexKey: flashcards are positional
                key={i}
                type="button"
                onClick={() => setFlipped((p) => ({ ...p, [i]: !p[i] }))}
                className="relative h-28 rounded-xl border hover:shadow-md transition-all group overflow-hidden"
                style={{ perspective: '600px' }}
              >
                <div
                  className="absolute inset-0 flex items-center justify-center px-4 text-sm font-semibold transition-transform duration-300"
                  style={{
                    backfaceVisibility: 'hidden',
                    transform: flipped[i] ? 'rotateY(180deg)' : 'rotateY(0deg)',
                    background: 'var(--card)',
                  }}
                >
                  <span className="text-center">{card.term}</span>
                </div>
                <div
                  className="absolute inset-0 flex items-center justify-center px-4 text-sm text-muted-foreground transition-transform duration-300"
                  style={{
                    backfaceVisibility: 'hidden',
                    transform: flipped[i] ? 'rotateY(0deg)' : 'rotateY(-180deg)',
                    background: '#6366f110',
                  }}
                >
                  <span className="text-center">{card.definition}</span>
                </div>
              </button>
            ))}
          </div>
        )}

        {flashcards && (
          <p className="text-xs text-muted-foreground mt-3 text-center">
            Click any card to flip it. Download as CSV to import into Anki or Quizlet.
          </p>
        )}
      </div>
    </div>
  );
}
