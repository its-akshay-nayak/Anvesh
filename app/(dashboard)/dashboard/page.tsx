import { auth } from '@/app/(auth)/auth';
import { getChatbotsByUserId, getChatbotHealthScore } from '@/lib/db/queries';
import Link from 'next/link';
import { Plus, GraduationCap, ExternalLink, Settings, BarChart3 } from 'lucide-react';

export default async function DashboardPage() {
  const session = await auth();
  const chatbots = await getChatbotsByUserId(session!.user!.id!);

  const chatbotsWithHealth = await Promise.all(
    chatbots.map(async (bot) => ({
      ...bot,
      healthScore: await getChatbotHealthScore(bot.id),
    })),
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold">My Chatbots</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Create and manage AI chatbots for your courses
          </p>
        </div>
        <Link
          href="/dashboard/chatbot/new"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Chatbot
        </Link>
      </div>

      {chatbotsWithHealth.length === 0 ? (
        <div className="text-center py-20 border-2 border-dashed rounded-xl">
          <GraduationCap className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold mb-2">No chatbots yet</h3>
          <p className="text-muted-foreground text-sm mb-6 max-w-sm mx-auto">
            Create your first course chatbot. Upload course materials and share a link with students
            — no student account required.
          </p>
          <Link
            href="/dashboard/chatbot/new"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Create First Chatbot
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {chatbotsWithHealth.map((bot) => (
            <div
              key={bot.id}
              className="group relative bg-card border rounded-xl p-5 hover:shadow-md transition-all"
            >
              {/* Status badge */}
              <div className="absolute top-4 right-4 flex items-center gap-1.5">
                <span
                  className={`w-2 h-2 rounded-full ${bot.isPublic ? 'bg-green-400' : 'bg-gray-300'}`}
                />
                <span className="text-xs text-muted-foreground">
                  {bot.isPublic ? 'Public' : 'Private'}
                </span>
              </div>

              <div className="flex items-start gap-3 mb-4">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center text-2xl flex-shrink-0"
                  style={{
                    background: `${bot.themeColor}20`,
                    border: `1px solid ${bot.themeColor}30`,
                  }}
                >
                  {bot.avatarEmoji}
                </div>
                <div className="min-w-0 pr-16">
                  <h3 className="font-semibold truncate">{bot.name}</h3>
                  <p className="text-xs text-muted-foreground truncate mt-0.5">
                    /{bot.slug}
                  </p>
                </div>
              </div>

              {bot.description && (
                <p className="text-sm text-muted-foreground line-clamp-2 mb-4">
                  {bot.description}
                </p>
              )}

              {/* Health score */}
              <div className="mb-4">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-muted-foreground">Knowledge coverage</span>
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

              <div className="flex items-center gap-2">
                <Link
                  href={`/dashboard/chatbot/${bot.id}`}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm hover:bg-muted transition-colors"
                >
                  <Settings className="w-3.5 h-3.5" />
                  Manage
                </Link>
                <Link
                  href={`/dashboard/chatbot/${bot.id}?tab=analytics`}
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg border hover:bg-muted transition-colors"
                  title="Analytics"
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                </Link>
                <a
                  href={`/c/${bot.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg border hover:bg-muted transition-colors"
                  title="Open chatbot"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
