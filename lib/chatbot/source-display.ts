/**
 * Human-friendly source titles and citation text cleanup for chat UI.
 */

export function formatSourceDisplayTitle(raw: string): string {
  let name = raw.trim();
  if (!name) return 'Document';

  name = name.replace(/\.(pdf|docx?|txt|md|pptx?|xlsx?)$/i, '');
  name = name.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  name = name.replace(/\(\d+\)\s*$/i, '').trim();

  // ALL_CAPS upload names → Title Case
  if (name === name.toUpperCase() && /[A-Z]/.test(name)) {
    name = name
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  if (name.length > 55) {
    name = `${name.slice(0, 52).trim()}…`;
  }

  return name;
}

/** Remove awkward meta-phrasing and raw filenames from assistant prose. */
export function cleanCitationProse(text: string): string {
  return text
    .replace(
      /We(?:'re| are) (?:using|referring to) the (?:course )?material[s]?,?\s*/gi,
      '',
    )
    .replace(
      /(?:According to|Based on) the (?:provided|uploaded) (?:course )?(?:document|material)[s]?,?\s*/gi,
      '',
    )
    .replace(
      /(?:the )?(?:provided|uploaded) (?:course )?(?:document|material)[s]?\s+(?:does not|doesn't|do not|don't)\s+/gi,
      'The materials do not ',
    )
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export interface CitationSourceLike {
  id?: string;
  title: string;
  url?: string;
  snippet?: string;
  page?: number;
  citationIndex?: number;
}

/** Extract citation sources from AI SDK message parts (writeSource stream). */
export function extractCitationSourcesFromParts(
  parts: unknown[] | undefined,
): CitationSourceLike[] {
  if (!parts?.length) return [];
  const out: CitationSourceLike[] = [];
  for (const part of parts) {
    if (
      part &&
      typeof part === 'object' &&
      'type' in part &&
      (part as { type: string }).type === 'source' &&
      'source' in part &&
      (part as { source: unknown }).source &&
      typeof (part as { source: { title?: unknown } }).source === 'object'
    ) {
      const src = (part as { source: CitationSourceLike }).source;
      if (src.title) out.push(src);
    }
  }
  return out;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Turn [1] markers into clickable citation links; strip trailing filenames. */
export function linkInlineCitations(
  text: string,
  sources: CitationSourceLike[],
): string {
  let result = cleanCitationProse(text);
  const deduped = dedupeSources(sources);

  for (let i = 0; i < deduped.length; i++) {
    const n = i + 1;
    const src = deduped[i];
    const titleVariants = new Set([
      src.title,
      formatSourceDisplayTitle(src.title),
      src.title.replace(/\s+/g, '_'),
      `${src.title.replace(/\s+/g, '_')}.pdf`,
    ]);

    for (const variant of titleVariants) {
      if (!variant) continue;
      const pattern = new RegExp(
        `\\[${n}\\]\\s*${escapeRegExp(variant)}`,
        'gi',
      );
      result = result.replace(pattern, `[${n}](citation:${n})`);
    }
  }

  return result.replace(/\[(\d{1,2})\](?!\()/g, (match, raw) => {
    const n = Number.parseInt(raw, 10);
    if (n >= 1 && n <= deduped.length) {
      return `[${n}](citation:${n})`;
    }
    return match;
  });
}

function dedupeSources(sources: CitationSourceLike[]): CitationSourceLike[] {
  const seen = new Set<string>();
  const out: CitationSourceLike[] = [];
  for (const src of sources) {
    const key = `${src.url ?? ''}|${src.title}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(src);
  }
  return out;
}
