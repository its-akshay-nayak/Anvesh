import { MDocument } from '@mastra/rag';
import { embedMany } from 'ai';
import { store as vectorStore } from '@/lib/db/vector-store';
import { getEmbeddingModel } from '@/lib/ai/embeddings';
import {
  updateCrawledSourceStatus,
  upsertCrawledPage,
  getCrawledPageHashesByChatbotId,
} from '@/lib/db/queries';
import * as cheerio from 'cheerio';
import { createHash } from 'node:crypto';

export interface CrawlRequestedEvent {
  name: 'crawl/url.requested';
  data: {
    crawledSourceId: string;
    chatbotId: string;
    userId: string;
    url: string;
    crawlDepth: number;
    /** Glob-style patterns that a URL must match to be crawled, e.g. ["/docs/*"] */
    includePatterns?: string[];
    /** Glob-style patterns that exclude a URL from crawling, e.g. ["/blog/*"] */
    excludePatterns?: string[];
  };
}

/** SHA-256 digest of a string — used for change-detection deduplication */
function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

/**
 * Extract clean readable text using Mozilla Readability (Firefox Reader Mode algorithm).
 * Falls back to cheerio for navigation-heavy pages that Readability can't parse.
 * jsdom is loaded dynamically — a top-level import breaks Vercel serverless (ERR_REQUIRE_ESM).
 */
async function extractTextFromHtml(
  html: string,
  baseUrl: string,
): Promise<{ title: string; text: string }> {
  try {
    const [{ JSDOM }, { Readability }] = await Promise.all([
      import('jsdom'),
      import('@mozilla/readability'),
    ]);
    const dom = new JSDOM(html, { url: baseUrl });
    const reader = new Readability(dom.window.document);
    const article = reader.parse();

    if (article?.textContent && article.textContent.trim().length > 100) {
      return {
        title: article.title?.trim() || baseUrl,
        text: article.textContent.replace(/\s+/g, ' ').trim(),
      };
    }
  } catch {
    // fall through to cheerio
  }

  const $ = cheerio.load(html);
  $('script, style, nav, footer, header, aside, .cookie-banner, .ad, iframe, noscript').remove();
  const title = $('title').text().trim() || $('h1').first().text().trim() || baseUrl;
  const contentEl = $('article, main, [role="main"], .content, .post, .article').first();
  const rawText = (contentEl.length > 0 ? contentEl : $('body'))
    .text()
    .replace(/\s+/g, ' ')
    .trim();

  return { title, text: rawText };
}

/** Check robots.txt — returns true if crawling is allowed */
async function isAllowedByRobots(url: string): Promise<boolean> {
  try {
    const { origin } = new URL(url);
    const res = await fetch(`${origin}/robots.txt`, {
      signal: AbortSignal.timeout(5000),
      headers: { 'User-Agent': 'AnveshAI-Crawler/1.0' },
    });
    if (!res.ok) return true;

    const text = await res.text();
    const pathname = new URL(url).pathname;
    const lines = text.split('\n').map((l) => l.trim());
    let applies = false;
    for (const line of lines) {
      if (line.toLowerCase().startsWith('user-agent:')) {
        const agent = line.slice('user-agent:'.length).trim();
        applies = agent === '*' || agent.toLowerCase().includes('anveshai');
      }
      if (applies && line.toLowerCase().startsWith('disallow:')) {
        const path = line.slice('disallow:'.length).trim();
        if (path && pathname.startsWith(path)) return false;
      }
    }
    return true;
  } catch {
    return true;
  }
}

/** Simple glob-style pattern matcher against the URL pathname. */
function matchesPattern(urlStr: string, pattern: string): boolean {
  try {
    const pathname = new URL(urlStr).pathname;
    const regex = new RegExp(
      `^${pattern
        .replace(/[.+^${}()|[\]\\]/g, '\\$&')
        .replace(/\*\*/g, '___DS___')
        .replace(/\*/g, '[^/]*')
        .replace(/___DS___/g, '.*')}(/.*)?$`,
    );
    return regex.test(pathname);
  } catch {
    return false;
  }
}

function isUrlAllowed(url: string, include: string[], exclude: string[]): boolean {
  if (exclude.some((p) => matchesPattern(url, p))) return false;
  if (include.length > 0 && !include.some((p) => matchesPattern(url, p))) return false;
  return true;
}

/**
 * Crawl all reachable same-origin pages up to `maxDepth` levels deep.
 * Returns an array of { url, html } objects.
 */
async function crawlPages(
  startUrl: string,
  maxDepth: number,
  includePatterns: string[] = [],
  excludePatterns: string[] = [],
): Promise<Array<{ url: string; html: string }>> {
  const visited = new Set<string>();
  const results: Array<{ url: string; html: string }> = [];
  const origin = new URL(startUrl).origin;

  const robotsCache = new Map<string, boolean>();
  async function checkRobots(url: string): Promise<boolean> {
    const o = new URL(url).origin;
    if (!robotsCache.has(o)) robotsCache.set(o, await isAllowedByRobots(url));
    return robotsCache.get(o) ?? true;
  }

  async function crawl(url: string, depth: number) {
    if (visited.has(url) || depth > maxDepth) return;
    visited.add(url);

    if (!(await checkRobots(url))) {
      console.log(`[crawler] Skipping ${url} (blocked by robots.txt)`);
      return;
    }

    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'AnveshAI-Crawler/1.0 (educational content indexer)',
          Accept: 'text/html',
        },
        signal: AbortSignal.timeout(15000),
      });

      if (!res.ok) return;
      if (!(res.headers.get('content-type') ?? '').includes('text/html')) return;

      const html = await res.text();
      results.push({ url, html });

      if (depth < maxDepth) {
        const $ = cheerio.load(html);
        const links: string[] = [];
        $('a[href]').each((_, el) => {
          const href = $(el).attr('href');
          if (!href) return;
          try {
            const resolved = new URL(href, url);
            if (resolved.origin === origin && !visited.has(resolved.href)) {
              links.push(resolved.href.split('#')[0]);
            }
          } catch { /* ignore malformed URLs */ }
        });

        const uniqueLinks = [...new Set(links)]
          .filter((l) => isUrlAllowed(l, includePatterns, excludePatterns))
          .slice(0, 20);
        await Promise.allSettled(uniqueLinks.map((link) => crawl(link, depth + 1)));
      }
    } catch (err) {
      console.warn(`[crawler] Failed to fetch ${url}:`, err);
    }
  }

  await crawl(startUrl, 1);
  return results;
}

export async function runCrawlUrlOnRequest(ctx: {
  event: CrawlRequestedEvent;
  step: {
    run: (name: string, fn: () => Promise<unknown>) => Promise<unknown>;
  };
}) {
  const { event, step } = ctx;
    const {
      crawledSourceId,
      chatbotId,
      userId,
      url,
      crawlDepth,
      includePatterns = [],
      excludePatterns = [],
    } = event.data;

    console.log(`[crawler] Starting crawl for ${url} (source ${crawledSourceId})`);
    await updateCrawledSourceStatus(crawledSourceId, 'crawling');

    // Step 1: Crawl pages
    const pages = (await step.run('crawl-pages', async () => {
      return crawlPages(url, crawlDepth, includePatterns, excludePatterns);
    })) as Array<{ url: string; html: string }>;

    if (pages.length === 0) {
      console.warn(`[crawler] No pages fetched from ${url}`);
      await updateCrawledSourceStatus(crawledSourceId, 'error', {
        errorMessage: 'No pages could be fetched from the URL',
      });
      return { success: false };
    }

    console.log(`[crawler] Fetched ${pages.length} page(s) from ${url}`);

    // Step 2: Load existing content hashes for this chatbot (deduplication).
    // We store as a plain object because Inngest serializes step results as JSON
    // (Maps serialize to {}). Convert back to Map after the step.
    const existingHashesObj = (await step.run('load-hashes', async () => {
      const map = await getCrawledPageHashesByChatbotId(chatbotId);
      return Object.fromEntries(map);
    })) as Record<string, string>;
    const existingHashes = new Map<string, string>(Object.entries(existingHashesObj));

    // Step 3: Extract text, compute hashes, skip unchanged pages
    const chunks = (await step.run('chunk-pages', async () => {
      const allChunks: Array<{ text: string; metadata: Record<string, unknown> }> = [];
      const pageResults: Array<{
        url: string;
        title: string;
        contentHash: string;
        status: 'embedded' | 'skipped' | 'error';
        chunkCount: number;
      }> = [];
      let pageTitle = '';

      for (const { url: pageUrl, html } of pages) {
        const { title, text } = await extractTextFromHtml(html, pageUrl);
        if (!pageTitle) pageTitle = title;
        if (!text || text.length < 50) continue;

        const contentHash = sha256(text);
        const existingHash = existingHashes.get(pageUrl);

        if (existingHash === contentHash) {
          // Content unchanged since last crawl — skip re-embedding
          pageResults.push({ url: pageUrl, title, contentHash, status: 'skipped', chunkCount: 0 });
          continue;
        }

        const doc = MDocument.fromText(text);
        const pageChunks = await doc.chunk({
          strategy: 'recursive',
          size: 2500,
          overlap: 250,
          separator: '\n',
        });

        for (const chunk of pageChunks) {
          allChunks.push({
            text: chunk.text,
            metadata: {
              ...chunk.metadata,
              sourceUrl: pageUrl,
              sourceTitle: title,
              chatbotId,
              userId,
              crawledSourceId,
              type: 'crawled',
            },
          });
        }

        pageResults.push({
          url: pageUrl,
          title,
          contentHash,
          status: 'embedded',
          chunkCount: pageChunks.length,
        });
      }

      return { chunks: allChunks, title: pageTitle, pageResults };
    })) as {
      chunks: Array<{ text: string; metadata: Record<string, unknown> }>;
      title: string;
      pageResults: Array<{
        url: string;
        title: string;
        contentHash: string;
        status: 'embedded' | 'skipped' | 'error';
        chunkCount: number;
      }>;
    };

    const newPages = chunks.pageResults.filter((p) => p.status === 'embedded');
    const skippedPages = chunks.pageResults.filter((p) => p.status === 'skipped');

    console.log(`[crawler] Embedding ${newPages.length} new/updated pages, ${skippedPages.length} unchanged (skipped)`);

    // Step 4: Embed new/changed pages only
    if (chunks.chunks.length > 0) {
      const { embeddings } = (await step.run('generate-embeddings', async () => {
        return embedMany({
          values: chunks.chunks.map((c) => c.text),
          model: getEmbeddingModel(),
        });
      })) as { embeddings: number[][] };

      console.log('[crawler] Storing embeddings');

      await step.run('upsert-embeddings', async () => {
        return vectorStore.upsert({
          indexName: process.env.INDEX_NAME as string,
          vectors: embeddings,
          metadata: chunks.chunks.map((c) => ({
            text: c.text,
            blobUrl: c.metadata.sourceUrl as string,
            blobDownloadUrl: c.metadata.sourceUrl as string,
            title: c.metadata.sourceTitle as string,
            // fileId = crawledSourceId makes crawled chunks discoverable via the
            // standard fileId-based RAG filter used by buildRAGContext.
            fileId: crawledSourceId,
            ...c.metadata,
          })),
        });
      });
    }

    // Step 5: Persist per-page records (for dedup on future crawls + UI display)
    await step.run('save-page-records', async () => {
      await Promise.allSettled(
        chunks.pageResults.map((p) =>
          upsertCrawledPage({
            crawledSourceId,
            chatbotId,
            url: p.url,
            title: p.title,
            contentHash: p.contentHash,
            status: p.status,
          }),
        ),
      );
    });

    // Step 6: Update crawl source status
    await step.run('update-status', async () => {
      await updateCrawledSourceStatus(crawledSourceId, 'embedded', {
        title: chunks.title,
        pageCount: pages.length,
      });
    });

    console.log(`[crawler] Done — ${newPages.length} page(s) embedded, ${skippedPages.length} unchanged (skipped)`);

    return {
      success: true,
      pages: pages.length,
      newPages: newPages.length,
      skippedPages: skippedPages.length,
      chunks: chunks.chunks.length,
    };
}
