import { notFound } from 'next/navigation';
import { getChatbotBySlug } from '@/lib/db/queries';
import { StudyModeUI } from '@/components/public-chat/study-mode-ui';
import type { Metadata } from 'next';

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const bot = await getChatbotBySlug(slug);
  return {
    title: bot ? `Study Mode — ${bot.name}` : 'Study Mode',
  };
}

export default async function StudyModePage({ params }: Props) {
  const { slug } = await params;
  const bot = await getChatbotBySlug(slug);

  if (!bot || !bot.isPublic) notFound();

  return (
    <StudyModeUI
      slug={slug}
      name={bot.name}
      avatarEmoji={bot.avatarEmoji}
      themeColor={bot.themeColor}
      welcomeMessage={bot.welcomeMessage}
      conversationStarters={(bot.conversationStarters as string[]) ?? []}
    />
  );
}
