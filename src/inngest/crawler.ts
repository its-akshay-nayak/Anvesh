import { inngest } from './client';
import type { CrawlRequestedEvent } from './crawler-handler';

/** Thin registration — cheerio/mastra/jsdom load inside crawler-handler at runtime only. */
export const crawlUrlOnRequest = inngest.createFunction(
  { id: 'crawl-url-on-request', name: 'Crawl URL on Request' },
  { event: 'crawl/url.requested' as CrawlRequestedEvent['name'] },
  async (ctx) => {
    const { runCrawlUrlOnRequest } = await import('./crawler-handler');
    return runCrawlUrlOnRequest(
      ctx as Parameters<typeof runCrawlUrlOnRequest>[0],
    );
  },
);
