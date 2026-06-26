'use client';

import { BookOpen, ExternalLink, FileText } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatSourceDisplayTitle } from '@/lib/chatbot/source-display';

export interface CitationSource {
  id: string;
  url: string;
  title: string;
  snippet?: string;
  page?: number;
  citationIndex?: number;
}

interface CitationSourcesProps {
  sources: CitationSource[];
  themeRgb: string;
  compact?: boolean;
  className?: string;
}

export function CitationSources({
  sources,
  themeRgb,
  compact = false,
  className,
}: CitationSourcesProps) {
  if (sources.length === 0) return null;

  const deduped = dedupeSources(sources);

  return (
    <div
      className={cn(
        'w-full rounded-xl border bg-black/20',
        compact ? 'px-3 py-2' : 'px-3.5 py-3',
        className,
      )}
      style={{ borderColor: `rgba(${themeRgb}, 0.25)` }}
    >
      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-slate-400">
        <BookOpen className="h-3 w-3" style={{ color: `rgb(${themeRgb})` }} />
        Sources
      </div>
      <div className="flex flex-col gap-2">
        {deduped.map((src, i) => {
          const num = src.citationIndex ?? i + 1;
          const label = formatSourceDisplayTitle(src.title);
          const Wrapper = src.url ? 'a' : 'div';
          return (
            <Wrapper
              key={`${src.id}-${num}`}
              {...(src.url
                ? {
                    href: src.url,
                    target: '_blank',
                    rel: 'noopener noreferrer',
                  }
                : {})}
              id={`source-${num}`}
              className={cn(
                'group flex gap-2.5 rounded-lg border border-white/5 bg-white/[0.03] p-2.5 transition-colors',
                src.url && 'hover:border-white/15 hover:bg-white/[0.06] cursor-pointer',
              )}
            >
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                style={{ background: `rgba(${themeRgb}, 0.55)` }}
              >
                {num}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-start gap-1.5">
                  <FileText
                    className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    style={{ color: `rgb(${themeRgb})` }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-slate-200">{label}</p>
                    {src.url && (
                      <p
                        className="mt-0.5 text-[11px] font-medium group-hover:underline"
                        style={{ color: `rgb(${themeRgb})` }}
                      >
                        Open document →
                      </p>
                    )}
                  </div>
                  {src.url && (
                    <ExternalLink className="ml-auto h-3 w-3 shrink-0 text-slate-500 opacity-60 group-hover:opacity-100" />
                  )}
                </div>
                {src.page != null && src.page > 0 && (
                  <p className="mt-0.5 pl-5 text-[10px] text-slate-500">Page {src.page}</p>
                )}
                {src.snippet && !compact && (
                  <p className="mt-1 line-clamp-2 pl-5 text-[11px] leading-relaxed text-slate-400">
                    {src.snippet}
                  </p>
                )}
              </div>
            </Wrapper>
          );
        })}
      </div>
    </div>
  );
}

function dedupeSources(sources: CitationSource[]): CitationSource[] {
  const seen = new Set<string>();
  const out: CitationSource[] = [];
  for (const src of sources) {
    const key = `${src.url}|${src.title}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(src);
  }
  return out;
}
