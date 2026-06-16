import { inngest } from './client';
import { MDocument } from '@mastra/rag';
import { embedMany } from 'ai';
import { store as vectorStore } from '@/lib/db/vector-store';
import { getEmbeddingModel } from '@/lib/ai/embeddings';
import {
  updateCrawledSourceStatus,
} from '@/lib/db/queries';
import * as cheerio from 'cheerio';

interface CrawlRequestedEvent {
  name: 'crawl/url.requested';
  data: {
    crawledSourceId: string;
    chatbotId: string;
    userId: string;
    url: string;
    crawlDepth: number;
  };
}

/**
 * Extract clean readable text from an HTML string using cheerio.
 * Removes scripts, styles, nav, footer, and other non-content elements.
 */
function extractTextFromHtml(html: string, baseUrl: string): { title: string; text: string } {
  const $ = cheerio.load(html);

  // Remove noise elements
  $('script, style, nav, footer, header, aside, .cookie-banner, .ad, iframe, noscript').remove();

  const title = $('title').text().trim() || $('h1').first().text().trim() || baseUrl;

  // Prefer article/main content over full body
  const contentEl = $('article, main, [role="main"], .content, .post, .article').first();
  const rawText = (contentEl.length > 0 ? contentEl : $('body'))
    .text()
    .replace(/\s+/g, ' ')
    .trim();

  return { title, text: rawText };
}

/**
 * Fetch all same-origin URLs from a page up to depth pages deep.
 * Returns an array of { url, html } objects.
 */
async function crawlPages(
  startUrl: string,
  maxDepth: number,
  publish: (data: unknown) => Promise<unknown>,
): Promise<Array<{ url: string; html: string }>> {
  const visited = new Set<string>();
  const results: Array<{ url: string; html: string }> = [];
  const origin = new URL(startUrl).origin;

  async function crawl(url: string, depth: number) {
    if (visited.has(url) || depth > maxDepth) return;
    visited.add(url);

    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'EduAI-Crawler/1.0 (educational content indexer)',
          Accept: 'text/html',
        },
        signal: AbortSignal.timeout(15000),
      });

      if (!res.ok) return;
      const contentType = res.headers.get('content-type') ?? '';
      if (!contentType.includes('text/html')) return;

      const html = await res.text();
      results.push({ url, html });

      if (depth < maxDepth) {
        // Extract links on the same origin
        const $ = cheerio.load(html);
        const links: string[] = [];
        $('a[href]').each((_, el) => {
          const href = $(el).attr('href');
          if (!href) return;
          try {
            const resolved = new URL(href, url);
            if (resolved.origin === origin && !visited.has(resolved.href)) {
              links.push(resolved.href.split('#')[0]); // strip fragments
            }
          } catch {
            // ignore malformed URLs
          }
        });

        // Crawl at most 20 unique sub-pages per level to avoid runaway crawls
        const uniqueLinks = [...new Set(links)].slice(0, 20);
        await Promise.allSettled(uniqueLinks.map((link) => crawl(link, depth + 1)));
      }
    } catch (err) {
      console.warn(`Failed to crawl ${url}:`, err);
    }
  }

  await publish({ step: 'crawling', message: `Starting crawl of ${startUrl}`, progress: 10 });
  await crawl(startUrl, 1);
  return results;
}

export const crawlUrlOnRequest = inngest.createFunction(
  { id: 'crawl-url-on-request', name: 'Crawl URL on Request' },
  { event: 'crawl/url.requested' as CrawlRequestedEvent['name'] },
  async ({ event, step, publish }) => {
    const { crawledSourceId, chatbotId, userId, url, crawlDepth } = event.data;

    const channel = `user:${userId}`;
    const topic = 'crawl-status';

    const pub = async (data: unknown): Promise<void> => {
      await publish({ channel, topic, data: { crawledSourceId, ...data as Record<string, unknown> } });
    };

    await pub({ status: 'started', step: 'init', message: 'Starting web crawl', progress: 0 });
    await updateCrawledSourceStatus(crawledSourceId, 'crawling');

    // Step 1: Crawl pages
    const pages = await step.run('crawl-pages', async () => {
      return crawlPages(url, crawlDepth, pub);
    });

    if (pages.length === 0) {
      await pub({ status: 'error', step: 'crawl', message: 'No pages could be fetched', progress: 0 });
      await updateCrawledSourceStatus(crawledSourceId, 'error', {
        errorMessage: 'No pages could be fetched from the URL',
      });
      return { success: false };
    }

    await pub({ status: 'processing', step: 'parsing', message: `Fetched ${pages.length} pages`, progress: 30 });

    // Step 2: Extract text and chunk
    const chunks = await step.run('chunk-pages', async () => {
      const allChunks: Array<{ text: string; metadata: Record<string, unknown> }> = [];
      let pageTitle = '';

      for (const { url: pageUrl, html } of pages) {
        const { title, text } = extractTextFromHtml(html, pageUrl);
        if (!pageTitle) pageTitle = title;
        if (!text || text.length < 50) continue;

        const doc = MDocument.fromText(text);
        const pageChunks = await doc.chunk({
          strategy: 'recursive',
          size: 512,
          overlap: 50,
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
      }

      return { chunks: allChunks, title: pageTitle };
    });

    await pub({ status: 'processing', step: 'embedding', message: 'Generating embeddings', progress: 60 });

    // Step 3: Embed
    const { embeddings } = await step.run('generate-embeddings', async () => {
      return embedMany({
        values: chunks.chunks.map(
          (c) => `${JSON.stringify(c.metadata)}\n\n${c.text}`,
        ),
        model: getEmbeddingModel(),
      });
    });

    await pub({ status: 'processing', step: 'storing', message: 'Storing embeddings', progress: 85 });

    // Step 4: Upsert to vector store
    await step.run('upsert-embeddings', async () => {
      return vectorStore.upsert({
        indexName: process.env.INDEX_NAME as string,
        vectors: embeddings,
        metadata: chunks.chunks.map((c) => ({
          text: c.text,
          blobUrl: c.metadata.sourceUrl as string,
          blobDownloadUrl: c.metadata.sourceUrl as string,
          title: c.metadata.sourceTitle as string,
          ...c.metadata,
        })),
      });
    });

    // Step 5: Update DB status
    await step.run('update-status', async () => {
      await updateCrawledSourceStatus(crawledSourceId, 'embedded', {
        title: chunks.title,
        pageCount: pages.length,
      });
    });

    await pub({
      status: 'completed',
      step: 'complete',
      message: `Crawled ${pages.length} pages, embedded ${chunks.chunks.length} chunks`,
      progress: 100,
    });

    return {
      success: true,
      pages: pages.length,
      chunks: chunks.chunks.length,
    };
  },
);
