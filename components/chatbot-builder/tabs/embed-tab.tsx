'use client';

import { useState } from 'react';
import type { DBChatbot } from '@/lib/db/schema';
import { Copy, Check, Code2, Globe } from 'lucide-react';

export function EmbedTab({ bot }: { bot: DBChatbot }) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [widgetPosition, setWidgetPosition] = useState<'bottom-right' | 'bottom-left'>('bottom-right');
  const [widgetLabel, setWidgetLabel] = useState('Ask AI');

  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL ?? 'https://yourapp.com';

  const iframeCode = `<iframe
  src="${origin}/c/${bot.slug}/embed"
  width="400"
  height="600"
  frameborder="0"
  allow="clipboard-write"
  style="border-radius: 16px; border: 1px solid #e5e7eb; box-shadow: 0 4px 24px rgba(0,0,0,0.1);"
  title="${bot.name}"
></iframe>`;

  const widgetCode = `<script
  src="${origin}/widget.js"
  data-chatbot="${bot.slug}"
  data-color="${bot.themeColor}"
  data-base-url="${origin}"
  data-position="${widgetPosition}"
  data-label="${widgetLabel}"
></script>`;

  const copy = async (text: string, key: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const shareUrl = `${origin}/c/${bot.slug}`;

  return (
    <div className="max-w-2xl space-y-6">
      {/* Share link */}
      <div className="p-4 rounded-xl border bg-muted/30">
        <div className="flex items-center gap-2 mb-2">
          <Globe className="w-4 h-4 text-indigo-500" />
          <h3 className="text-sm font-semibold">Share Link</h3>
        </div>
        <p className="text-xs text-muted-foreground mb-3">
          Share this URL with students. No account required.
        </p>
        <div className="flex gap-2">
          <input
            readOnly
            value={shareUrl}
            className="flex-1 px-3 py-2 rounded-lg border bg-background text-sm font-mono"
          />
          <button
            type="button"
            onClick={() => copy(shareUrl, 'share')}
            className="px-3 py-2 rounded-lg border bg-background hover:bg-muted transition-colors flex items-center gap-1.5 text-sm"
          >
            {copiedKey === 'share' ? (
              <><Check className="w-3.5 h-3.5 text-green-500" /> Copied</>
            ) : (
              <><Copy className="w-3.5 h-3.5" /> Copy</>
            )}
          </button>
        </div>
      </div>

      {/* iFrame embed */}
      <div className="p-4 rounded-xl border">
        <div className="flex items-center gap-2 mb-2">
          <Code2 className="w-4 h-4 text-indigo-500" />
          <h3 className="text-sm font-semibold">iFrame Embed</h3>
        </div>
        <p className="text-xs text-muted-foreground mb-3">
          Paste this into your course website HTML to embed the chatbot inline.
        </p>
        <div className="relative">
          <pre className="bg-muted px-4 py-3 rounded-lg text-xs font-mono overflow-x-auto whitespace-pre leading-relaxed">
            {iframeCode}
          </pre>
          <button
            type="button"
            onClick={() => copy(iframeCode, 'iframe')}
            className="absolute top-2 right-2 px-2 py-1 rounded bg-background border text-xs flex items-center gap-1 hover:bg-muted transition-colors"
          >
            {copiedKey === 'iframe' ? (
              <><Check className="w-3 h-3 text-green-500" /> Copied</>
            ) : (
              <><Copy className="w-3 h-3" /> Copy</>
            )}
          </button>
        </div>
      </div>

      {/* Popup widget */}
      <div className="p-4 rounded-xl border">
        <div className="flex items-center gap-2 mb-2">
          <Code2 className="w-4 h-4 text-indigo-500" />
          <h3 className="text-sm font-semibold">Popup Widget</h3>
          <span className="px-1.5 py-0.5 rounded text-xs bg-indigo-50 text-indigo-600 font-medium">
            Recommended
          </span>
        </div>
        <p className="text-xs text-muted-foreground mb-3">
          Paste this before the closing <code>&lt;/body&gt;</code> tag. Adds a floating chat button to any page.
        </p>

        {/* Widget configuration */}
        <div className="grid grid-cols-2 gap-3 mb-3">
          <div>
            <label htmlFor="widget-label" className="text-xs font-medium block mb-1">Button label</label>
            <input
              id="widget-label"
              type="text"
              value={widgetLabel}
              onChange={(e) => setWidgetLabel(e.target.value)}
              maxLength={20}
              className="w-full px-3 py-1.5 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div>
            <label htmlFor="widget-position" className="text-xs font-medium block mb-1">Position</label>
            <select
              id="widget-position"
              value={widgetPosition}
              onChange={(e) => setWidgetPosition(e.target.value as 'bottom-right' | 'bottom-left')}
              className="w-full px-3 py-1.5 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="bottom-right">Bottom right</option>
              <option value="bottom-left">Bottom left</option>
            </select>
          </div>
        </div>
        <div className="relative">
          <pre className="bg-muted px-4 py-3 rounded-lg text-xs font-mono overflow-x-auto whitespace-pre leading-relaxed">
            {widgetCode}
          </pre>
          <button
            type="button"
            onClick={() => copy(widgetCode, 'widget')}
            className="absolute top-2 right-2 px-2 py-1 rounded bg-background border text-xs flex items-center gap-1 hover:bg-muted transition-colors"
          >
            {copiedKey === 'widget' ? (
              <><Check className="w-3 h-3 text-green-500" /> Copied</>
            ) : (
              <><Copy className="w-3 h-3" /> Copy</>
            )}
          </button>
        </div>
      </div>

      {/* Preview button */}
      <div className="flex gap-3">
        <a
          href={`/c/${bot.slug}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm hover:bg-muted transition-colors"
        >
          Open student view
        </a>
        <a
          href={`/c/${bot.slug}/embed`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm hover:bg-muted transition-colors"
        >
          Preview embed
        </a>
      </div>
    </div>
  );
}
