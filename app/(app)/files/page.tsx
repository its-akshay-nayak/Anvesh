import { auth } from '../../(auth)/auth';
import { redirect } from 'next/navigation';
import FileManager from '@/components/file-manager/file-manager';
import { inngest } from '@/src/inngest/client';
import { getSubscriptionToken, type Realtime } from '@inngest/realtime';

export default async function Page() {
  const session = await auth();

  if (!session?.user || session.user.type === 'guest') {
    redirect('/login?callbackUrl=/files');
  }

  // Inngest realtime (WebSocket) only works when the Inngest Cloud server is
  // reachable.  In local dev (`INNGEST_DEV_SERVER_HOST` or no
  // `INNGEST_API_BASE_URL`) the subscription token points at localhost:8288
  // which is rarely running, causing noisy WebSocket errors in the browser.
  // The file manager already has 5-second SWR polling as a reliable fallback,
  // so skip realtime unless we're explicitly in a cloud/production environment.
  const isProduction =
    process.env.NODE_ENV === 'production' &&
    !!process.env.INNGEST_API_BASE_URL &&
    !process.env.INNGEST_API_BASE_URL.includes('localhost');

  let token: Realtime.Subscribe.Token | null = null;
  if (isProduction) {
    try {
      token = await getSubscriptionToken(inngest, {
        channel: `user:${session.user.id}`,
        topics: ['embed-file-status'],
      });
    } catch {
      // Inngest credentials missing or server unreachable — SWR polling handles updates
    }
  }

  return <FileManager token={token} />;
}
