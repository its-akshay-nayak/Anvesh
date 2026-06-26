'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ChevronRight, Loader2, Plus, X, RotateCcw } from 'lucide-react';
import { ModelPicker } from './model-picker';
import {
  buildDefaultWelcomeMessage,
  buildDefaultSystemPrompt,
  DEFAULT_CONVERSATION_STARTERS,
  isDefaultWelcomeMessage,
  isDefaultSystemPrompt,
} from '@/lib/chatbot/defaults';

const EMOJIS = ['🤖', '📚', '🎓', '💡', '🔬', '🧪', '📐', '🌍', '💻', '🎨', '🏛️', '🔭'];
const COLORS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#f59e0b',
  '#10b981', '#3b82f6', '#ef4444', '#14b8a6',
];

function Step({ n, label, active, done }: { n: number; label: string; active: boolean; done: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <div
        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold transition-colors ${
          done
            ? 'bg-indigo-600 text-white'
            : active
            ? 'bg-indigo-100 text-indigo-700 border-2 border-indigo-600'
            : 'bg-muted text-muted-foreground'
        }`}
      >
        {done ? <Check className="w-3.5 h-3.5" /> : n}
      </div>
      <span className={`text-sm ${active ? 'font-medium' : 'text-muted-foreground'}`}>{label}</span>
    </div>
  );
}

export function ChatbotWizard() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    name: '',
    slug: '',
    description: '',
    avatarEmoji: '🤖',
    themeColor: '#6366f1',
    welcomeMessage: buildDefaultWelcomeMessage('your course'),
    systemPrompt: buildDefaultSystemPrompt('your course assistant', ''),
    isPublic: true,
    conversationStarters: [...DEFAULT_CONVERSATION_STARTERS],
    modelId: 'groq-llama3-70b',
  });

  const set = (key: string, value: unknown) => setForm((f) => ({ ...f, [key]: value }));

  const autoSlug = (name: string) =>
    name
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 50);

  const updateName = (v: string) => {
    setForm((f) => {
      const next = { ...f, name: v };
      if (!f.slug || f.slug === autoSlug(f.name)) {
        next.slug = autoSlug(v);
      }
      // Keep prefilled prompts in sync until the user edits them
      if (isDefaultWelcomeMessage(f.welcomeMessage, f.name || 'your course')) {
        next.welcomeMessage = buildDefaultWelcomeMessage(v || 'your course');
      }
      if (isDefaultSystemPrompt(f.systemPrompt, f.name || 'your course assistant', f.description)) {
        next.systemPrompt = buildDefaultSystemPrompt(v || 'your course assistant', f.description);
      }
      return next;
    });
  };

  const addStarter = () => {
    if (form.conversationStarters.length < 6) {
      set('conversationStarters', [...form.conversationStarters, '']);
    }
  };

  const removeStarter = (i: number) => {
    set('conversationStarters', form.conversationStarters.filter((_, idx) => idx !== i));
  };

  const updateStarter = (i: number, v: string) => {
    const starters = [...form.conversationStarters];
    starters[i] = v;
    set('conversationStarters', starters);
  };

  const handleCreate = async () => {
    setSaving(true);
    setError('');

    const starters = form.conversationStarters.filter((s) => s.trim());

    try {
      const res = await fetch('/api/chatbot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, conversationStarters: starters }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? 'Failed to create chatbot');
        return;
      }

      const bot = await res.json();
      router.push(`/dashboard/chatbot/${bot.id}`);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const canNext1 = form.name.trim().length >= 2 && /^[a-z0-9-]{3,}$/.test(form.slug);

  return (
    <div>
      {/* Progress */}
      <div className="flex items-center gap-4 mb-8">
        <Step n={1} label="Basic Info" active={step === 1} done={step > 1} />
        <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
        <Step n={2} label="Configure" active={step === 2} done={step > 2} />
        <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
        <Step n={3} label="Preview & Create" active={step === 3} done={false} />
      </div>

      {/* Step 1 */}
      {step === 1 && (
        <div className="space-y-6">
          <div>
            <label htmlFor="wiz-name" className="block text-sm font-medium mb-1.5">Chatbot Name *</label>
            <input
              id="wiz-name"
              type="text"
              value={form.name}
              onChange={(e) => updateName(e.target.value)}
              placeholder="e.g. Introduction to Biology"
              className="w-full px-3 py-2 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="wiz-slug" className="block text-sm font-medium mb-1.5">
              URL Slug *
              <span className="text-muted-foreground font-normal ml-1">
                (yourdomain.com/c/<strong>{form.slug || 'your-slug'}</strong>)
              </span>
            </label>
            <input
              id="wiz-slug"
              type="text"
              value={form.slug}
              onChange={(e) => set('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
              placeholder="intro-to-biology"
              className="w-full px-3 py-2 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Lowercase letters, numbers, and hyphens only. Min 3 characters.
            </p>
          </div>

          <div>
            <label htmlFor="wiz-desc" className="block text-sm font-medium mb-1.5">Description</label>
            <textarea
              id="wiz-desc"
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              placeholder="What is this chatbot for?"
              rows={2}
              className="w-full px-3 py-2 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            />
          </div>

          <div>
            <p className="block text-sm font-medium mb-2">Avatar</p>
            <div className="flex flex-wrap gap-2">
              {EMOJIS.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => set('avatarEmoji', e)}
                  className={`w-9 h-9 rounded-lg text-xl flex items-center justify-center transition-all ${
                    form.avatarEmoji === e
                      ? 'ring-2 ring-indigo-500 ring-offset-2 scale-110'
                      : 'border hover:border-indigo-300'
                  }`}
                >
                  {e}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="block text-sm font-medium mb-2">Theme Color</p>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => set('themeColor', c)}
                  className={`w-8 h-8 rounded-full transition-all ${
                    form.themeColor === c ? 'ring-2 ring-offset-2 scale-110' : ''
                  }`}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStep(2)}
            disabled={!canNext1}
            className="w-full py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-medium disabled:opacity-40 hover:bg-indigo-700 transition-colors"
          >
            Continue
          </button>
        </div>
      )}

      {/* Step 2 */}
      {step === 2 && (
        <div className="space-y-6">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="wiz-welcome" className="block text-sm font-medium">
                Welcome Message
              </label>
              <button
                type="button"
                onClick={() => set('welcomeMessage', buildDefaultWelcomeMessage(form.name || 'your course'))}
                className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-700"
              >
                <RotateCcw className="w-3 h-3" /> Reset template
              </button>
            </div>
            <p className="text-xs text-muted-foreground mb-2">
              Shown to students when they open the chat. Edit freely — add your course name, tone, or rules.
            </p>
            <textarea
              id="wiz-welcome"
              value={form.welcomeMessage}
              onChange={(e) => set('welcomeMessage', e.target.value)}
              rows={8}
              className="w-full px-3 py-2 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-y min-h-[140px]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="wiz-prompt" className="block text-sm font-medium">
                System Prompt
              </label>
              <button
                type="button"
                onClick={() =>
                  set(
                    'systemPrompt',
                    buildDefaultSystemPrompt(form.name || 'your course assistant', form.description),
                  )
                }
                className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-700"
              >
                <RotateCcw className="w-3 h-3" /> Reset template
              </button>
            </div>
            <p className="text-xs text-muted-foreground mb-2">
              Instructions that shape how the AI responds — tone, citation rules, academic integrity, language behavior.
            </p>
            <textarea
              id="wiz-prompt"
              value={form.systemPrompt}
              onChange={(e) => set('systemPrompt', e.target.value)}
              rows={14}
              className="w-full px-3 py-2 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-y min-h-[240px] font-mono leading-relaxed"
            />
          </div>

          <div>
            <p className="block text-sm font-medium mb-2">
              Conversation Starters
              <span className="text-muted-foreground font-normal ml-1">(up to 6)</span>
            </p>
            <div className="space-y-2">
              {form.conversationStarters.map((s, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: starters are positional
                <div key={i} className="flex gap-2">
                  <input
                    type="text"
                    value={s}
                    onChange={(e) => updateStarter(i, e.target.value)}
                    placeholder={`Suggestion ${i + 1}…`}
                    className="flex-1 px-3 py-2 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => removeStarter(i)}
                    className="p-2 rounded-lg border hover:bg-muted transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {form.conversationStarters.length < 6 && (
                <button
                  type="button"
                  onClick={addStarter}
                  className="inline-flex items-center gap-1.5 text-sm text-indigo-600 hover:text-indigo-700"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add suggestion
                </button>
              )}
            </div>
          </div>

          <div>
            <p className="block text-sm font-medium mb-1.5">AI Model</p>
            <p className="text-xs text-muted-foreground mb-2">
              Open-source models (Groq, Ollama) are free or local — configure API keys in <code className="bg-muted px-0.5 rounded">.env</code>.
            </p>
            <ModelPicker
              value={form.modelId}
              onChange={(id) => set('modelId', id)}
            />
          </div>

          <div className="flex items-center justify-between py-3 px-4 rounded-lg border">
            <div>
              <p className="text-sm font-medium">Public Access</p>
              <p className="text-xs text-muted-foreground mt-0.5">Students can access without logging in</p>
            </div>
            <button
              type="button"
              onClick={() => set('isPublic', !form.isPublic)}
              className={`relative w-11 h-6 rounded-full transition-colors ${
                form.isPublic ? 'bg-indigo-600' : 'bg-muted-foreground/30'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                  form.isPublic ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="flex-1 py-2.5 rounded-lg border text-sm font-medium hover:bg-muted transition-colors"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="flex-1 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition-colors"
            >
              Preview
            </button>
          </div>
        </div>
      )}

      {/* Step 3 — Preview */}
      {step === 3 && (
        <div className="space-y-6">
          <div className="border rounded-xl overflow-hidden">
            {/* Mock chat header */}
            <div
              className="flex items-center gap-3 px-4 py-3 border-b"
              style={{ background: `${form.themeColor}10` }}
            >
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center text-xl"
                style={{ background: `${form.themeColor}20` }}
              >
                {form.avatarEmoji}
              </div>
              <div>
                <p className="font-semibold text-sm">{form.name || 'Your Chatbot'}</p>
                <p className="text-xs text-muted-foreground">
                  /c/{form.slug || 'your-slug'}
                </p>
              </div>
            </div>

            {/* Mock message */}
            <div className="p-4">
              <div className="flex items-start gap-3">
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center text-base flex-shrink-0"
                  style={{ background: `${form.themeColor}20` }}
                >
                  {form.avatarEmoji}
                </div>
                <div
                  className="rounded-2xl rounded-tl-sm px-4 py-2.5 text-sm max-w-[80%]"
                  style={{
                    background: `${form.themeColor}10`,
                    border: `1px solid ${form.themeColor}20`,
                  }}
                >
                  {form.welcomeMessage}
                </div>
              </div>
              {form.conversationStarters.filter((s) => s.trim()).length > 0 && (
                <div className="flex flex-wrap gap-2 mt-3 ml-10">
                  {form.conversationStarters.filter((s) => s.trim()).slice(0, 3).map((s) => (
                    <span
                      key={s}
                      className="px-3 py-1 rounded-full text-xs border"
                      style={{
                        color: form.themeColor,
                        borderColor: `${form.themeColor}40`,
                        background: `${form.themeColor}08`,
                      }}
                    >
                      {s}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {error && (
            <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="flex-1 py-2.5 rounded-lg border text-sm font-medium hover:bg-muted transition-colors"
            >
              Back
            </button>
            <button
              type="button"
              onClick={handleCreate}
              disabled={saving}
              className="flex-1 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Creating…
                </>
              ) : (
                'Create Chatbot'
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
