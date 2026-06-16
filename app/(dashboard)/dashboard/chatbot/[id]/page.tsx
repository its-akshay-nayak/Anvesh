import { auth } from '@/app/(auth)/auth';
import { getChatbotById, getManagedFilesByUserId } from '@/lib/db/queries';
import { notFound, redirect } from 'next/navigation';
import { ChatbotManager } from '@/components/chatbot-builder/chatbot-manager';

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}

export default async function ChatbotManagerPage({ params, searchParams }: Props) {
  const session = await auth();
  if (!session?.user?.id) redirect('/login');

  const { id } = await params;
  const { tab } = await searchParams;

  const [bot, allFiles] = await Promise.all([
    getChatbotById(id),
    getManagedFilesByUserId(session.user.id),
  ]);

  if (!bot) notFound();
  if (bot.userId !== session.user.id) redirect('/dashboard');

  return (
    <ChatbotManager
      bot={bot}
      allFiles={allFiles}
      initialTab={tab ?? 'files'}
    />
  );
}
