'use client';

import { useEffect, useState } from 'react';
import {
  AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import {
  MessageSquare, Users, ThumbsUp, AlertTriangle,
  TrendingUp, BookOpen, Sparkles,
} from 'lucide-react';
import type { DBChatbotAnalyticsSummary } from '@/lib/db/schema';

interface AnalyticsData {
  totalMessages: number;
  totalSessions: number;
  avgRating: number | null;
  unansweredCount: number;
  dailyStats: DBChatbotAnalyticsSummary[];
  knowledgeGaps: string[];
  healthScore: number;
}

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  color = 'indigo',
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  sub?: string;
  color?: string;
}) {
  const colors: Record<string, string> = {
    indigo: 'bg-indigo-50 text-indigo-600',
    green: 'bg-green-50 text-green-600',
    amber: 'bg-amber-50 text-amber-600',
    red: 'bg-red-50 text-red-600',
  };

  return (
    <div className="bg-card border rounded-xl p-4">
      <div className="flex items-start justify-between mb-3">
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${colors[color]}`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-sm text-muted-foreground mt-0.5">{label}</p>
      {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
    </div>
  );
}

export function AnalyticsTab({ botId }: { botId: string }) {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/chatbot/${botId}/analytics`)
      .then((r) => r.json())
      .then(setData)
      .finally(() => setLoading(false));
  }, [botId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!data) {
    return <p className="text-sm text-muted-foreground">Failed to load analytics.</p>;
  }

  const ratingPercent =
    data.avgRating != null ? Math.round(data.avgRating * 100) : null;

  const chartData = data.dailyStats.length > 0
    ? data.dailyStats.map((d) => ({
        date: new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        messages: d.totalMessages,
        sessions: d.uniqueSessions,
        unanswered: d.unansweredCount,
      }))
    : [{ date: 'No data', messages: 0, sessions: 0, unanswered: 0 }];

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={MessageSquare}
          label="Total Messages"
          value={data.totalMessages.toLocaleString()}
          color="indigo"
        />
        <StatCard
          icon={Users}
          label="Unique Sessions"
          value={data.totalSessions.toLocaleString()}
          color="green"
        />
        <StatCard
          icon={ThumbsUp}
          label="Helpfulness Rating"
          value={ratingPercent != null ? `${ratingPercent}%` : 'N/A'}
          sub="Based on thumbs up/down"
          color="amber"
        />
        <StatCard
          icon={AlertTriangle}
          label="Knowledge Gaps"
          value={data.unansweredCount}
          sub="Questions without KB match"
          color="red"
        />
      </div>

      {/* Health score */}
      <div className="bg-card border rounded-xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <TrendingUp className="w-4 h-4 text-indigo-500" />
          <h3 className="font-semibold text-sm">Knowledge Base Health</h3>
        </div>
        <div className="flex items-end gap-4">
          <div className="text-4xl font-bold" style={{
            color: data.healthScore >= 70 ? '#22c55e' : data.healthScore >= 40 ? '#f59e0b' : '#ef4444',
          }}>
            {data.healthScore}%
          </div>
          <p className="text-sm text-muted-foreground mb-1">
            of student questions answered from course materials (last 7 days)
          </p>
        </div>
        <div className="mt-3 h-2 rounded-full bg-muted overflow-hidden">
          <div
            className="h-full rounded-full transition-all"
            style={{
              width: `${data.healthScore}%`,
              background: data.healthScore >= 70 ? '#22c55e' : data.healthScore >= 40 ? '#f59e0b' : '#ef4444',
            }}
          />
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          {data.healthScore < 50
            ? 'Low coverage — consider uploading more course materials.'
            : data.healthScore < 80
            ? 'Good coverage — upload more materials to improve further.'
            : 'Excellent coverage!'}
        </p>
      </div>

      {/* Daily messages chart */}
      <div className="bg-card border rounded-xl p-4">
        <div className="flex items-center gap-2 mb-4">
          <BookOpen className="w-4 h-4 text-indigo-500" />
          <h3 className="font-semibold text-sm">Daily Activity</h3>
        </div>
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="date" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip
              contentStyle={{
                fontSize: '12px',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
              }}
            />
            <Area
              type="monotone"
              dataKey="messages"
              stroke="#6366f1"
              fill="#6366f120"
              strokeWidth={2}
              name="Messages"
            />
            <Area
              type="monotone"
              dataKey="sessions"
              stroke="#10b981"
              fill="#10b98120"
              strokeWidth={2}
              name="Sessions"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Unanswered by day */}
      {data.dailyStats.length > 0 && (
        <div className="bg-card border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <h3 className="font-semibold text-sm">Daily Knowledge Gaps</h3>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip
                contentStyle={{ fontSize: '12px', borderRadius: '8px' }}
              />
              <Bar dataKey="unanswered" fill="#f59e0b" radius={[3, 3, 0, 0]} name="Unanswered" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Knowledge gaps list */}
      {data.knowledgeGaps.length > 0 && (
        <div className="bg-card border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <h3 className="font-semibold text-sm">Recent Knowledge Gaps</h3>
            <span className="text-xs text-muted-foreground">
              — questions with no matching course material
            </span>
          </div>
          <div className="space-y-2">
            {[...new Set(data.knowledgeGaps)].map((q) => (
              <div
                key={q}
                className="flex items-start gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-100 text-sm"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 mt-0.5" />
                <span className="text-amber-900">{q}</span>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            Upload materials covering these topics to improve your chatbot's coverage.
          </p>
        </div>
      )}

      {data.totalMessages === 0 && (
        <div className="py-8 text-center">
          <MessageSquare className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">
            No activity yet. Share your chatbot with students to see analytics.
          </p>
        </div>
      )}
    </div>
  );
}
