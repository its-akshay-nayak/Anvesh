import { getChatbotBySlug } from '@/lib/db/queries';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { PublicChatUI } from '@/components/public-chat/public-chat-ui';
import type { Metadata } from 'next';

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const bot = await getChatbotBySlug(slug);
  if (!bot || !bot.isPublic) return { title: 'Chatbot' };
  return {
    title: bot.name,
    description: bot.description ?? `Chat with ${bot.name}`,
  };
}

export default async function PublicChatPage({ params }: Props) {
  const { slug } = await params;
  const bot = await getChatbotBySlug(slug);

  if (!bot || !bot.isPublic) notFound();

  return (
    <div className="h-screen flex flex-col">
      {/* Study mode banner */}
      <div className="flex items-center justify-center gap-2 px-4 py-1.5 bg-indigo-50 border-b text-xs text-indigo-700">
        Want a personalized study session?
        <Link
          href={`/c/${bot.slug}/study`}
          className="font-semibold underline underline-offset-2 hover:opacity-80"
        >
          Enter Study Mode →
        </Link>
      </div>
      <div className="flex-1 overflow-hidden">
        <PublicChatUI
          slug={bot.slug}
          name={bot.name}
          description={bot.description ?? ''}
          avatarEmoji={bot.avatarEmoji}
          welcomeMessage={bot.welcomeMessage}
          themeColor={bot.themeColor}
          conversationStarters={bot.conversationStarters ?? []}
          isEmbed={false}
        />
      </div>
    </div>
  );
}
