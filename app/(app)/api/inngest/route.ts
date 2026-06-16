import { serve } from 'inngest/next';
import { inngest } from '@/src/inngest/client';
import { embedFileOnUpload } from '@/src/inngest/ingest';
import { analyticsRollup } from '@/src/inngest/analytics-rollup';
import { crawlUrlOnRequest } from '@/src/inngest/crawler';

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [
    embedFileOnUpload,
    analyticsRollup,
    crawlUrlOnRequest,
  ],
});
