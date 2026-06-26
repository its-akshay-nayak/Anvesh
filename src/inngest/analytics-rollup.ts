import { inngest } from './client';

/** Thin registration — DB client opens inside analytics-handler at runtime only. */
export const analyticsRollup = inngest.createFunction(
  { id: 'analytics-daily-rollup', name: 'Daily Analytics Rollup' },
  { cron: '0 2 * * *' },
  async (ctx) => {
    const { runAnalyticsRollup } = await import('./analytics-handler');
    return runAnalyticsRollup(
      ctx as Parameters<typeof runAnalyticsRollup>[0],
    );
  },
);
