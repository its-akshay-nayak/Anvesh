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
    <div className="relative flex h-screen flex-col overflow-hidden bg-[#0a1214]">
      {/* Study mode banner */}
      <div
        className="relative z-20 flex shrink-0 items-center justify-center gap-2 border-b border-teal-500/20 px-4 py-2 text-xs text-teal-200"
        style={{ background: 'linear-gradient(90deg, rgba(20,184,166,0.12), rgba(99,102,241,0.08))' }}
      >
        <span className="text-slate-400">Want a personalized study session?</span>
        <Link
          href={`/c/${bot.slug}/study`}
          className="font-semibold text-teal-300 underline underline-offset-2 hover:text-teal-200"
        >
          Enter Study Mode →
        </Link>
      </div>
      <div className="relative min-h-0 flex-1">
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
