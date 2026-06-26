import { auth } from '@/app/(auth)/auth';
import { getChatbotsByUserId, getChatbotHealthScore, getChatbotAnalytics } from '@/lib/db/queries';
import Link from 'next/link';
import { Plus, GraduationCap, Settings, BarChart3, MessageSquare, Users, BookOpen, Zap } from 'lucide-react';
import { CopyPublicLinkButton } from '@/components/chatbot-builder/copy-public-link-button';

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) return null;
  const chatbots = await getChatbotsByUserId(session.user.id);

  const chatbotsWithData = await Promise.all(
    chatbots.map(async (bot) => {
      const [health, analytics] = await Promise.all([
        getChatbotHealthScore(bot.id),
        getChatbotAnalytics(bot.id),
      ]);
      return { ...bot, healthScore: health, analytics };
    }),
  );

  const totalMessages = chatbotsWithData.reduce((s, b) => s + b.analytics.totalMessages, 0);
  const totalSessions = chatbotsWithData.reduce((s, b) => s + b.analytics.totalSessions, 0);
  const publicBots = chatbotsWithData.filter((b) => b.isPublic).length;

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Chatbots</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Build AI assistants from your course materials and share them with students.
          </p>
        </div>
        <Link
          href="/dashboard/chatbot/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl gradient-teal text-background text-sm font-semibold hover:opacity-90 transition-opacity shadow-sm"
        >
          <Plus className="w-4 h-4" />
          New Chatbot
        </Link>
      </div>

      {/* Stats row */}
      {chatbots.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'Chatbots', value: chatbots.length, icon: <GraduationCap className="w-4 h-4 text-indigo-500" /> },
            { label: 'Public', value: publicBots, icon: <Zap className="w-4 h-4 text-emerald-500" /> },
            { label: 'Student sessions', value: totalSessions, icon: <Users className="w-4 h-4 text-blue-500" /> },
            { label: 'Messages answered', value: totalMessages, icon: <MessageSquare className="w-4 h-4 text-purple-500" /> },
          ].map(({ label, value, icon }) => (
            <div key={label} className="bg-card border rounded-xl px-5 py-4">
              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                {icon}
                {label}
              </div>
              <p className="text-2xl font-bold tabular-nums">{value.toLocaleString()}</p>
            </div>
          ))}
        </div>
      )}

      {/* Empty state */}
      {chatbotsWithData.length === 0 ? (
        <div className="text-center py-24 border-2 border-dashed rounded-2xl bg-muted/20">
          <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center mx-auto mb-4">
            <GraduationCap className="w-7 h-7 text-indigo-500" />
          </div>
          <h3 className="text-lg font-semibold mb-2">No chatbots yet</h3>
          <p className="text-muted-foreground text-sm mb-6 max-w-sm mx-auto leading-relaxed">
            Create your first course chatbot. Upload course materials and share a link with students — no student account needed.
          </p>
          <Link
            href="/dashboard/chatbot/new"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl gradient-teal text-background text-sm font-semibold hover:opacity-90 transition-opacity"
          >
            <Plus className="w-4 h-4" />
            Create First Chatbot
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {chatbotsWithData.map((bot) => (
            <div
              key={bot.id}
              className="group relative bg-card border rounded-2xl p-5 hover:shadow-md hover:border-indigo-200 transition-all cursor-pointer"
            >
              <Link
                href={`/dashboard/chatbot/${bot.id}`}
                className="absolute inset-0 z-0 rounded-2xl"
                aria-label={`Open ${bot.name} chatbot`}
              />

              {/* Public badge */}
              <div className="absolute top-4 right-4 z-[1] pointer-events-none flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${bot.isPublic ? 'bg-emerald-400' : 'bg-gray-300'}`} />
                <span className="text-xs text-muted-foreground font-medium">
                  {bot.isPublic ? 'Public' : 'Private'}
                </span>
              </div>

              {/* Bot identity */}
              <div className="relative z-[1] pointer-events-none flex items-center gap-3 mb-4">
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl flex-shrink-0 font-medium"
                  style={{ background: `${bot.themeColor}18`, border: `1.5px solid ${bot.themeColor}30` }}
                >
                  {bot.avatarEmoji}
                </div>
                <div className="min-w-0 pr-14">
                  <h3 className="font-semibold truncate group-hover:text-indigo-600 transition-colors">{bot.name}</h3>
                  <p className="text-xs text-muted-foreground truncate">/c/{bot.slug}</p>
                </div>
              </div>

              {bot.description && (
                <p className="relative z-[1] pointer-events-none text-sm text-muted-foreground line-clamp-2 mb-4 leading-relaxed">
                  {bot.description}
                </p>
              )}

              {/* Mini stats */}
              <div className="relative z-[1] pointer-events-none flex items-center gap-4 text-xs text-muted-foreground mb-4">
                <span className="flex items-center gap-1">
                  <Users className="w-3 h-3" />
                  {bot.analytics.totalSessions} sessions
                </span>
                <span className="flex items-center gap-1">
                  <MessageSquare className="w-3 h-3" />
                  {bot.analytics.totalMessages} messages
                </span>
              </div>

              {/* Health bar */}
              <div className="relative z-[1] pointer-events-none mb-4">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-muted-foreground flex items-center gap-1">
                    <BookOpen className="w-3 h-3" />
                    Knowledge coverage
                  </span>
                  <span
                    className="font-semibold"
                    style={{ color: bot.healthScore >= 70 ? '#22c55e' : bot.healthScore >= 40 ? '#f59e0b' : '#ef4444' }}
                  >
                    {bot.healthScore}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${bot.healthScore}%`,
                      background: bot.healthScore >= 70 ? '#22c55e' : bot.healthScore >= 40 ? '#f59e0b' : '#ef4444',
                    }}
                  />
                </div>
              </div>

              {/* Actions — pointer-events-auto so they don't trigger the card link */}
              <div className="relative z-10 flex items-center gap-2">
                <Link
                  href={`/dashboard/chatbot/${bot.id}/manage`}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-muted hover:bg-muted/80 text-sm font-medium transition-colors"
                >
                  <Settings className="w-3.5 h-3.5" />
                  Manage
                </Link>
                <Link
                  href={`/dashboard/chatbot/${bot.id}/manage?tab=analytics`}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg border hover:bg-muted transition-colors bg-card"
                  title="Analytics"
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                </Link>
                {bot.isPublic && (
                  <CopyPublicLinkButton
                    slug={bot.slug}
                    className="w-9 h-9 bg-card"
                    title="Copy public link"
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
