'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { DBChatbot } from '@/lib/db/schema';
import { Loader2, Save, Trash2, AlertTriangle, Plus, X, RotateCcw } from 'lucide-react';
import { ModelPicker } from '../model-picker';
import {
  buildDefaultWelcomeMessage,
  buildDefaultSystemPrompt,
} from '@/lib/chatbot/defaults';

const EMOJIS = ['🤖', '📚', '🎓', '💡', '🔬', '🧪', '📐', '🌍', '💻', '🎨', '🏛️', '🔭'];
const COLORS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#f59e0b',
  '#10b981', '#3b82f6', '#ef4444', '#14b8a6',
];

export function SettingsTab({ bot }: { bot: DBChatbot }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    name: bot.name,
    slug: bot.slug,
    description: bot.description ?? '',
    avatarEmoji: bot.avatarEmoji,
    themeColor: bot.themeColor,
    welcomeMessage: bot.welcomeMessage,
    systemPrompt: bot.systemPrompt ?? '',
    isPublic: bot.isPublic,
    conversationStarters: (bot.conversationStarters ?? []).length > 0
      ? bot.conversationStarters!
      : [''],
    modelId: bot.modelId,
    maxContextTokens: bot.maxContextTokens ?? 0,
    temperature: bot.temperature ?? 70,
    maxTokens: bot.maxTokens ?? 0,
  });

  const set = (key: string, value: unknown) =>
    setForm((f) => ({ ...f, [key]: value }));

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setSaved(false);

    const starters = (form.conversationStarters as string[]).filter((s) => s.trim());

    try {
      const res = await fetch(`/api/chatbot/${bot.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, conversationStarters: starters }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? 'Failed to save');
        return;
      }

      setSaved(true);
      router.refresh();
      setTimeout(() => setSaved(false), 3000);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    await fetch(`/api/chatbot/${bot.id}`, { method: 'DELETE' });
    router.push('/dashboard');
  };

  const addStarter = () => {
    const s = form.conversationStarters as string[];
    if (s.length < 6) set('conversationStarters', [...s, '']);
  };

  const removeStarter = (i: number) => {
    const s = form.conversationStarters as string[];
    set('conversationStarters', s.filter((_, idx) => idx !== i));
  };

  const updateStarter = (i: number, v: string) => {
    const s = [...(form.conversationStarters as string[])];
    s[i] = v;
    set('conversationStarters', s);
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium mb-1.5">Name</label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
            className="w-full px-3 py-2 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1.5">URL Slug</label>
          <input
            type="text"
            value={form.slug}
            onChange={(e) => set('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
            className="w-full px-3 py-2 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium mb-1.5">Description</label>
        <textarea
          value={form.description}
          onChange={(e) => set('description', e.target.value)}
          rows={2}
          className="w-full px-3 py-2 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="block text-sm font-medium">Welcome Message</label>
          <button
            type="button"
            onClick={() => set('welcomeMessage', buildDefaultWelcomeMessage(form.name))}
            className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-700"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset template
          </button>
        </div>
        <p className="text-xs text-muted-foreground mb-2">
          First message students see when they open your chatbot. Fully editable.
        </p>
        <textarea
          value={form.welcomeMessage}
          onChange={(e) => set('welcomeMessage', e.target.value)}
          rows={8}
          className="w-full px-3 py-2 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-y min-h-[140px]"
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="block text-sm font-medium">System Prompt</label>
          <button
            type="button"
            onClick={() =>
              set('systemPrompt', buildDefaultSystemPrompt(form.name, form.description))
            }
            className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-700"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset template
          </button>
        </div>
        <p className="text-xs text-muted-foreground mb-2">
          Core AI instructions: tone, citation rules, academic integrity, and how to handle unknown topics.
        </p>
        <textarea
          value={form.systemPrompt}
          onChange={(e) => set('systemPrompt', e.target.value)}
          rows={14}
          className="w-full px-3 py-2 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-y min-h-[240px] font-mono leading-relaxed"
        />
      </div>

      <div>
        <label className="block text-sm font-medium mb-2">Conversation Starters</label>
        <div className="space-y-2">
          {(form.conversationStarters as string[]).map((s, i) => (
            <div key={i} className="flex gap-2">
              <input
                type="text"
                value={s}
                onChange={(e) => updateStarter(i, e.target.value)}
                placeholder={`Suggestion ${i + 1}…`}
                className="flex-1 px-3 py-2 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                onClick={() => removeStarter(i)}
                className="p-2 rounded-lg border hover:bg-muted transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          {(form.conversationStarters as string[]).length < 6 && (
            <button
              onClick={addStarter}
              className="inline-flex items-center gap-1.5 text-sm text-indigo-600 hover:text-indigo-700"
            >
              <Plus className="w-3.5 h-3.5" /> Add suggestion
            </button>
          )}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium mb-2">Avatar</label>
        <div className="flex flex-wrap gap-2">
          {EMOJIS.map((e) => (
            <button
              key={e}
              onClick={() => set('avatarEmoji', e)}
              className={`w-9 h-9 rounded-lg text-xl flex items-center justify-center transition-all ${
                form.avatarEmoji === e ? 'ring-2 ring-indigo-500 ring-offset-2 scale-110' : 'border hover:border-indigo-300'
              }`}
            >
              {e}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium mb-2">Theme Color</label>
        <div className="flex flex-wrap gap-2">
          {COLORS.map((c) => (
            <button
              key={c}
              onClick={() => set('themeColor', c)}
              className={`w-8 h-8 rounded-full transition-all ${form.themeColor === c ? 'ring-2 ring-offset-2 scale-110' : ''}`}
              style={{ background: c }}
            />
          ))}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium mb-1.5">AI Model</label>
        <p className="text-xs text-muted-foreground mb-2">
          Choose the language model that powers this chatbot. Open-source models via Groq or Ollama are free/local.
        </p>
        <ModelPicker
          value={form.modelId}
          onChange={(id) => set('modelId', id)}
        />
      </div>

      <div>
        <label className="block text-sm font-medium mb-1">Context Token Budget</label>
        <p className="text-xs text-muted-foreground mb-2">
          Limit how many tokens of retrieved knowledge are included in each response.
          Set to 0 for no limit. Lower values reduce costs; higher values allow richer answers.
        </p>
        <div className="flex items-center gap-3">
          <input
            type="number"
            min={0}
            max={8000}
            step={500}
            value={form.maxContextTokens}
            onChange={(e) => set('maxContextTokens', Math.max(0, Number(e.target.value)))}
            className="w-32 px-3 py-2 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <span className="text-sm text-muted-foreground">
            {form.maxContextTokens === 0
              ? 'No limit (use all retrieved context)'
              : `≈${form.maxContextTokens} tokens max context`}
          </span>
        </div>
        <div className="flex gap-2 mt-2 flex-wrap">
          {([0, 1000, 2000, 4000] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => set('maxContextTokens', v)}
              className={`px-2.5 py-1 rounded-lg text-xs border transition-colors ${
                form.maxContextTokens === v ? 'bg-primary text-primary-foreground border-primary' : 'hover:border-primary/50'
              }`}
            >
              {v === 0 ? 'Unlimited' : `${v}`}
            </button>
          ))}
        </div>
      </div>

      {/* Temperature */}
      <div className="space-y-2">
        <label htmlFor="temperature-range" className="block text-sm font-medium">
          Temperature — {(form.temperature / 100).toFixed(2)}
        </label>
        <p className="text-xs text-muted-foreground">
          Controls creativity vs. accuracy. Lower values (0.2–0.5) give more focused answers;
          higher values (0.7–1.0) allow more varied, creative responses.
        </p>
        <input
          id="temperature-range"
          type="range"
          min={0}
          max={100}
          step={5}
          value={form.temperature}
          onChange={(e) => set('temperature', Number(e.target.value))}
          className="w-full accent-primary"
        />
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>Precise (0.0)</span>
          <div className="flex gap-2">
            {([20, 40, 70, 90] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => set('temperature', v)}
                className={`px-2 py-0.5 rounded border text-xs transition-colors ${
                  form.temperature === v ? 'bg-primary text-primary-foreground border-primary' : 'hover:border-primary/50'
                }`}
              >
                {(v / 100).toFixed(1)}
              </button>
            ))}
          </div>
          <span>Creative (1.0)</span>
        </div>
      </div>

      {/* Max output tokens */}
      <div className="space-y-2">
        <label htmlFor="max-tokens-input" className="block text-sm font-medium">Max Output Tokens</label>
        <p className="text-xs text-muted-foreground">
          Maximum tokens the AI can generate per response. 0 uses the model's default.
          Higher values allow longer answers but cost more.
        </p>
        <div className="flex items-center gap-3">
          <input
            id="max-tokens-input"
            type="number"
            min={0}
            max={8192}
            step={256}
            value={form.maxTokens}
            onChange={(e) => set('maxTokens', Math.max(0, Number(e.target.value)))}
            className="w-32 px-3 py-2 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <span className="text-sm text-muted-foreground">
            {form.maxTokens === 0 ? 'Model default' : `${form.maxTokens} tokens max`}
          </span>
        </div>
        <div className="flex gap-2 flex-wrap">
          {([0, 512, 1024, 2048, 4096] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => set('maxTokens', v)}
              className={`px-2.5 py-1 rounded-lg text-xs border transition-colors ${
                form.maxTokens === v ? 'bg-primary text-primary-foreground border-primary' : 'hover:border-primary/50'
              }`}
            >
              {v === 0 ? 'Default' : `${v}`}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between py-3 px-4 rounded-lg border">
        <div>
          <p className="text-sm font-medium">Public Access</p>
          <p className="text-xs text-muted-foreground mt-0.5">Students can access without logging in</p>
        </div>
        <button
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

      {error && (
        <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {saved && (
        <div className="px-4 py-3 rounded-lg bg-green-50 border border-green-200 text-green-700 text-sm">
          Settings saved successfully!
        </div>
      )}

      <button
        onClick={handleSave}
        disabled={saving}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 transition-colors"
      >
        {saving ? (
          <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</>
        ) : (
          <><Save className="w-4 h-4" /> Save Changes</>
        )}
      </button>

      {/* Danger zone */}
      <div className="border border-red-200 rounded-xl p-4 mt-8">
        <h3 className="text-sm font-semibold text-red-700 flex items-center gap-1.5 mb-2">
          <AlertTriangle className="w-4 h-4" /> Danger Zone
        </h3>
        <p className="text-xs text-muted-foreground mb-3">
          Deleting this chatbot will remove it permanently along with all student conversations and analytics.
        </p>
        {!confirmDelete ? (
          <button
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 text-red-700 border border-red-200 text-sm hover:bg-red-100 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete Chatbot
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-sm text-red-700">Are you sure?</span>
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-sm hover:bg-red-700 transition-colors disabled:opacity-60"
            >
              {deleting ? 'Deleting…' : 'Yes, delete'}
            </button>
            <button
              onClick={() => setConfirmDelete(false)}
              className="px-3 py-1.5 rounded-lg border text-sm hover:bg-muted transition-colors"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
