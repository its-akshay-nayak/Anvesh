import { auth } from '@/app/(auth)/auth';
import { getChatbotById } from '@/lib/db/queries';
import { notFound, redirect } from 'next/navigation';
import { ChatbotDashboard } from '@/components/chatbot-builder/chatbot-dashboard';

interface Props {
  params: Promise<{ id: string }>;
}

export default async function ChatbotDashboardPage({ params }: Props) {
  const session = await auth();
  if (!session?.user?.id) redirect('/login');

  const { id } = await params;
  const bot = await getChatbotById(id);

  if (!bot) notFound();
  if (bot.userId !== session.user.id) redirect('/dashboard');

  return <ChatbotDashboard bot={bot} />;
}
