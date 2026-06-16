'use client';

import { useState } from 'react';
import { PublicChatUI } from './public-chat-ui';
import { BookOpen, ChevronDown, ChevronUp, Lightbulb, Target, Languages, Sparkles } from 'lucide-react';

interface Props {
  slug: string;
  name: string;
  avatarEmoji: string;
  themeColor: string;
  welcomeMessage: string;
  conversationStarters: string[];
}

const FOCUS_AREAS = [
  { id: 'explain', label: 'Explain concepts simply', emoji: '📖' },
  { id: 'quiz', label: 'Quiz me on this topic', emoji: '🧠' },
  { id: 'examples', label: 'Give me real-world examples', emoji: '🌍' },
  { id: 'summary', label: 'Summarize key points', emoji: '📝' },
  { id: 'problem', label: 'Help me solve problems', emoji: '🔢' },
  { id: 'compare', label: 'Compare and contrast ideas', emoji: '⚖️' },
];

const RESPONSE_STYLES = [
  { id: 'concise', label: 'Concise' },
  { id: 'detailed', label: 'Detailed' },
  { id: 'socratic', label: 'Socratic (asks me questions)' },
  { id: 'bullet', label: 'Bullet points' },
];

const DIFFICULTY_LEVELS = [
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
];

export function StudyModeUI({ slug, name, avatarEmoji, themeColor, welcomeMessage, conversationStarters }: Props) {
  const [step, setStep] = useState<'configure' | 'chat'>('configure');
  const [focusArea, setFocusArea] = useState('explain');
  const [style, setStyle] = useState('detailed');
  const [difficulty, setDifficulty] = useState('intermediate');
  const [language, setLanguage] = useState('');
  const [topic, setTopic] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const buildCustomWelcome = () => {
    const focus = FOCUS_AREAS.find((f) => f.id === focusArea);
    const styleLabel = RESPONSE_STYLES.find((s) => s.id === style)?.label ?? '';
    const diffLabel = DIFFICULTY_LEVELS.find((d) => d.id === difficulty)?.label ?? '';
    const langNote = language ? ` Please respond in ${language}.` : '';
    const topicNote = topic ? ` I want to focus on: ${topic}.` : '';
    return `Hi! I'm studying ${name} in ${diffLabel.toLowerCase()} mode. ${focus?.label ?? 'Help me learn'}.${topicNote} Please keep responses ${styleLabel.toLowerCase()}.${langNote}`;
  };

  const builtStarters = [
    focusArea === 'quiz' ? 'Quiz me on the main concepts' : 'What are the key topics I should know?',
    focusArea === 'examples' ? 'Give me a real-world example' : 'Explain the most important concept',
    topic ? `Help me understand ${topic}` : 'What should I study first?',
    'Create a study plan for this material',
  ];

  if (step === 'chat') {
    return (
      <div className="h-screen flex flex-col">
        <div className="flex items-center gap-2 px-4 py-2 border-b text-sm text-muted-foreground bg-muted/30">
          <BookOpen className="w-3.5 h-3.5" />
          Study Mode — {FOCUS_AREAS.find((f) => f.id === focusArea)?.label}
          <button
            type="button"
            onClick={() => setStep('configure')}
            className="ml-auto text-xs hover:underline"
          >
            ← Edit preferences
          </button>
        </div>
        <div className="flex-1 overflow-hidden">
          <PublicChatUI
            slug={slug}
            name={name}
            avatarEmoji={avatarEmoji}
            welcomeMessage={buildCustomWelcome()}
            themeColor={themeColor}
            conversationStarters={builtStarters}
            studySystemSuffix={`\n\nStudent study preferences:\n- Focus: ${FOCUS_AREAS.find((f) => f.id === focusArea)?.label}\n- Style: ${RESPONSE_STYLES.find((s) => s.id === style)?.label}\n- Level: ${DIFFICULTY_LEVELS.find((d) => d.id === difficulty)?.label}${topic ? `\n- Topic focus: ${topic}` : ''}${language ? `\n- Preferred language: ${language}` : ''}`}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50/50 to-purple-50/50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-background rounded-2xl border shadow-lg overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-6 pb-4 border-b">
          <div className="flex items-center gap-3 mb-1">
            <span className="text-3xl">{avatarEmoji}</span>
            <div>
              <h1 className="text-lg font-bold">{name}</h1>
              <p className="text-xs text-muted-foreground">Personalize your study session</p>
            </div>
          </div>
        </div>

        <div className="px-6 py-5 space-y-5">
          {/* Topic focus (optional) */}
          <div>
            <label htmlFor="study-topic" className="block text-sm font-medium mb-1.5 flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-indigo-500" />
              What topic do you want to focus on? <span className="text-muted-foreground font-normal">(optional)</span>
            </label>
            <input
              id="study-topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. photosynthesis, World War II, derivatives…"
              className="w-full px-3 py-2 rounded-lg border text-sm bg-background focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Learning goal */}
          <div>
            <p className="text-sm font-medium mb-2 flex items-center gap-1.5">
              <Lightbulb className="w-3.5 h-3.5 text-indigo-500" />
              What do you want to do?
            </p>
            <div className="grid grid-cols-2 gap-2">
              {FOCUS_AREAS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFocusArea(f.id)}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm text-left transition-colors ${
                    focusArea === f.id
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 font-medium'
                      : 'hover:border-indigo-300 hover:bg-muted/30'
                  }`}
                >
                  <span>{f.emoji}</span>
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Advanced options */}
          <div>
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              <Sparkles className="w-3.5 h-3.5" />
              Advanced preferences
            </button>

            {showAdvanced && (
              <div className="mt-3 space-y-4">
                {/* Difficulty */}
                <div>
                  <p className="text-xs font-medium mb-1.5 text-muted-foreground uppercase tracking-wide">Difficulty level</p>
                  <div className="flex gap-2">
                    {DIFFICULTY_LEVELS.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setDifficulty(d.id)}
                        className={`flex-1 py-1.5 rounded-lg text-xs border transition-colors ${
                          difficulty === d.id
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'hover:border-indigo-300'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Response style */}
                <div>
                  <p className="text-xs font-medium mb-1.5 text-muted-foreground uppercase tracking-wide">Response style</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {RESPONSE_STYLES.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setStyle(s.id)}
                        className={`py-1.5 px-2 rounded-lg text-xs border transition-colors ${
                          style === s.id
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'hover:border-indigo-300'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Language */}
                <div>
                  <label htmlFor="study-language" className="block text-xs font-medium mb-1.5 text-muted-foreground uppercase tracking-wide flex items-center gap-1">
                    <Languages className="w-3 h-3" /> Preferred language
                  </label>
                  <input
                    id="study-language"
                    type="text"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    placeholder="e.g. Spanish, French, Hindi… (leave blank for auto)"
                    className="w-full px-3 py-2 rounded-lg border text-sm bg-background focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="px-6 pb-6">
          <button
            type="button"
            onClick={() => setStep('chat')}
            className="w-full py-3 rounded-xl font-semibold text-white transition-all hover:opacity-90 active:scale-[0.98]"
            style={{ background: themeColor }}
          >
            Start Study Session →
          </button>
          <a
            href={`/c/${slug}`}
            className="block text-center text-xs text-muted-foreground mt-3 hover:underline"
          >
            Skip setup — go to regular chat
          </a>
        </div>
      </div>
    </div>
  );
}
