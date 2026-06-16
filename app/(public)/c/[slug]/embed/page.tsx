import { getChatbotBySlug } from '@/lib/db/queries';
import { notFound } from 'next/navigation';
import { PublicChatUI } from '@/components/public-chat/public-chat-ui';

interface Props {
  params: Promise<{ slug: string }>;
}

export default async function EmbedPage({ params }: Props) {
  const { slug } = await params;
  const bot = await getChatbotBySlug(slug);

  if (!bot || !bot.isPublic) notFound();

  return (
    <PublicChatUI
      slug={bot.slug}
      name={bot.name}
      description={bot.description ?? ''}
      avatarEmoji={bot.avatarEmoji}
      welcomeMessage={bot.welcomeMessage}
      themeColor={bot.themeColor}
      conversationStarters={bot.conversationStarters ?? []}
      isEmbed={true}
    />
  );
}
