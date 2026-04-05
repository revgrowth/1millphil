"use client"

import { useEffect, useState, useCallback } from "react"
import {
  Loader2,
  Users,
  UserPlus,
  FileVideo,
  FilePlus,
  Clock,
  Timer,
  RefreshCw,
} from "lucide-react"
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts"
import { createClient } from "@/lib/supabase/client"
import type { SubmissionStatus } from "@/types/database"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type Metrics = {
  totalUsers: number
  newUsersThisWeek: number
  totalSubmissions: number
  submissionsThisWeek: number
  pendingReview: number
  avgDuration: number | null
}

type WeeklyData = { week: string; count: number }
type ThemeData = { theme: string; count: number }
type StatusData = { status: string; count: number; color: string }

const STATUS_COLORS: Record<SubmissionStatus, string> = {
  processing: "#D2D4D6",
  transcribing: "#60A5FA",
  summarizing: "#1FAF74",
  ready: "#4ADE80",
  reviewed: "#60A5FA",
  flagged: "#FBBF24",
  awarded: "#FACC15",
  error: "#F87171",
}

const STATUS_LABELS: Record<string, string> = {
  processing: "Processing",
  transcribing: "Transcribing",
  summarizing: "Summarizing",
  ready: "Ready",
  reviewed: "Reviewed",
  flagged: "Flagged",
  awarded: "Awarded",
  error: "Error",
}

// ---------------------------------------------------------------------------
// Metric Card
// ---------------------------------------------------------------------------

function MetricCard({
  label,
  value,
  icon: Icon,
  color,
}: {
  label: string
  value: string | number
  icon: React.ElementType
  color: string
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
      <div className="flex items-center gap-3">
        <div
          className={`flex h-10 w-10 items-center justify-center rounded-lg ${color}`}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="font-body text-xs text-brand-silver/60">{label}</p>
          <p className="font-heading text-2xl font-bold text-brand-white">
            {value}
          </p>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Chart wrapper
// ---------------------------------------------------------------------------

function ChartCard({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
      <h3 className="mb-4 font-heading text-sm font-semibold text-brand-white">
        {title}
      </h3>
      {children}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Custom tooltip
// ---------------------------------------------------------------------------

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: { value: number; name?: string; payload?: { status?: string } }[]
  label?: string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-white/10 bg-brand-charcoal px-3 py-2 shadow-lg">
      {label && (
        <p className="mb-1 font-body text-xs text-brand-silver/60">{label}</p>
      )}
      {payload.map((p, i) => (
        <p key={i} className="font-body text-sm font-medium text-brand-white">
          {p.payload?.status
            ? STATUS_LABELS[p.payload.status] || p.payload.status
            : p.name || ""}{" "}
          {p.value}
        </p>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDuration(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = Math.round(seconds % 60)
  return `${m}:${String(s).padStart(2, "0")}`
}

function getWeekLabel(date: Date): string {
  const month = date.toLocaleString("en-US", { month: "short" })
  const day = date.getDate()
  return `${month} ${day}`
}

function getWeekStart(date: Date): string {
  const d = new Date(date)
  d.setDate(d.getDate() - d.getDay())
  d.setHours(0, 0, 0, 0)
  return d.toISOString().slice(0, 10)
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function AnalyticsPage() {
  const [metrics, setMetrics] = useState<Metrics | null>(null)
  const [weeklyData, setWeeklyData] = useState<WeeklyData[]>([])
  const [themeData, setThemeData] = useState<ThemeData[]>([])
  const [statusData, setStatusData] = useState<StatusData[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const loadAnalytics = useCallback(async () => {
    const supabase = createClient()
    const oneWeekAgo = new Date(
      Date.now() - 7 * 24 * 60 * 60 * 1000
    ).toISOString()

    // Parallel queries
    const [
      usersTotal,
      usersWeek,
      subsTotal,
      subsWeek,
      subsPending,
      allSubs,
    ] = await Promise.all([
      supabase
        .from("profiles")
        .select("id", { count: "exact", head: true }),
      supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .gte("created_at", oneWeekAgo),
      supabase
        .from("submissions")
        .select("id", { count: "exact", head: true }),
      supabase
        .from("submissions")
        .select("id", { count: "exact", head: true })
        .gte("created_at", oneWeekAgo),
      supabase
        .from("submissions")
        .select("id", { count: "exact", head: true })
        .eq("status", "ready"),
      supabase
        .from("submissions")
        .select(
          "created_at, video_duration_seconds, status, ai_themes"
        )
        .order("created_at", { ascending: true }),
    ])

    const submissions = allSubs.data ?? []

    // Avg duration
    const durations = submissions
      .map((s) => s.video_duration_seconds)
      .filter((d): d is number => d != null)
    const avgDuration =
      durations.length > 0
        ? durations.reduce((a, b) => a + b, 0) / durations.length
        : null

    setMetrics({
      totalUsers: usersTotal.count ?? 0,
      newUsersThisWeek: usersWeek.count ?? 0,
      totalSubmissions: subsTotal.count ?? 0,
      submissionsThisWeek: subsWeek.count ?? 0,
      pendingReview: subsPending.count ?? 0,
      avgDuration,
    })

    // Weekly submissions (last 12 weeks)
    const weekMap = new Map<string, number>()
    const now = new Date()
    // Initialize last 12 weeks
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now)
      d.setDate(d.getDate() - i * 7)
      weekMap.set(getWeekStart(d), 0)
    }
    for (const sub of submissions) {
      const key = getWeekStart(new Date(sub.created_at))
      if (weekMap.has(key)) {
        weekMap.set(key, (weekMap.get(key) ?? 0) + 1)
      }
    }
    setWeeklyData(
      Array.from(weekMap.entries()).map(([week, count]) => ({
        week: getWeekLabel(new Date(week)),
        count,
      }))
    )

    // Theme aggregation
    const themeCounts = new Map<string, number>()
    for (const sub of submissions) {
      if (sub.status === "error" || !sub.ai_themes) continue
      for (const t of sub.ai_themes) {
        themeCounts.set(t, (themeCounts.get(t) ?? 0) + 1)
      }
    }
    const sortedThemes = Array.from(themeCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([theme, count]) => ({ theme, count }))
    setThemeData(sortedThemes)

    // Status breakdown
    const statusCounts = new Map<string, number>()
    for (const sub of submissions) {
      statusCounts.set(sub.status, (statusCounts.get(sub.status) ?? 0) + 1)
    }
    setStatusData(
      Array.from(statusCounts.entries())
        .map(([status, count]) => ({
          status,
          count,
          color:
            STATUS_COLORS[status as SubmissionStatus] ?? "#D2D4D6",
        }))
        .sort((a, b) => b.count - a.count)
    )

    setLoading(false)
    setRefreshing(false)
  }, [])

  useEffect(() => {
    loadAnalytics()
  }, [loadAnalytics])

  const handleRefresh = () => {
    setRefreshing(true)
    loadAnalytics()
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-emerald-teal" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold text-brand-white">
            Analytics
          </h1>
          <p className="mt-1 font-body text-sm text-brand-silver/60">
            Platform overview and submission insights.
          </p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-4 py-2.5 font-body text-sm text-brand-silver transition-all hover:border-white/20 hover:bg-white/[0.1] hover:text-brand-white disabled:opacity-50"
        >
          <RefreshCw
            className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
          />
          Refresh
        </button>
      </div>

      {/* Metric Cards */}
      {metrics && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <MetricCard
            label="Total Registrations"
            value={metrics.totalUsers}
            icon={Users}
            color="bg-brand-emerald-teal/10 text-brand-emerald-teal"
          />
          <MetricCard
            label="New This Week"
            value={metrics.newUsersThisWeek}
            icon={UserPlus}
            color="bg-brand-soft-aqua/10 text-brand-soft-aqua"
          />
          <MetricCard
            label="Total Submissions"
            value={metrics.totalSubmissions}
            icon={FileVideo}
            color="bg-brand-deep-blue/20 text-brand-deep-blue"
          />
          <MetricCard
            label="Submissions This Week"
            value={metrics.submissionsThisWeek}
            icon={FilePlus}
            color="bg-blue-400/10 text-blue-400"
          />
          <MetricCard
            label="Pending Review"
            value={metrics.pendingReview}
            icon={Clock}
            color="bg-amber-400/10 text-amber-400"
          />
          <MetricCard
            label="Avg Video Duration"
            value={
              metrics.avgDuration != null
                ? formatDuration(metrics.avgDuration)
                : "—"
            }
            icon={Timer}
            color="bg-purple-400/10 text-purple-400"
          />
        </div>
      )}

      {/* Charts row */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Submissions Over Time */}
        <ChartCard title="Submissions Over Time (12 weeks)">
          {weeklyData.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={weeklyData}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.06)"
                />
                <XAxis
                  dataKey="week"
                  tick={{ fontSize: 11, fill: "#D2D4D680" }}
                  tickLine={false}
                  axisLine={{ stroke: "rgba(255,255,255,0.1)" }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "#D2D4D680" }}
                  tickLine={false}
                  axisLine={{ stroke: "rgba(255,255,255,0.1)" }}
                />
                <Tooltip content={<ChartTooltip />} />
                <Line
                  type="monotone"
                  dataKey="count"
                  name="Submissions"
                  stroke="#1FAF74"
                  strokeWidth={2}
                  dot={{ fill: "#1FAF74", r: 3 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <p className="py-16 text-center font-body text-sm text-brand-silver/40">
              No data yet.
            </p>
          )}
        </ChartCard>

        {/* Status Breakdown */}
        <ChartCard title="Status Breakdown">
          {statusData.length > 0 ? (
            <div className="flex items-center gap-6">
              <ResponsiveContainer width="50%" height={220}>
                <PieChart>
                  <Pie
                    data={statusData}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={85}
                    strokeWidth={0}
                  >
                    {statusData.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex-1 space-y-2">
                {statusData.map((s) => (
                  <div
                    key={s.status}
                    className="flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: s.color }}
                      />
                      <span className="font-body text-xs text-brand-silver/70">
                        {STATUS_LABELS[s.status] || s.status}
                      </span>
                    </div>
                    <span className="font-heading text-xs font-semibold text-brand-white">
                      {s.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="py-16 text-center font-body text-sm text-brand-silver/40">
              No data yet.
            </p>
          )}
        </ChartCard>
      </div>

      {/* Top Themes */}
      <ChartCard title="Top Themes (across all submissions)">
        {themeData.length > 0 ? (
          <ResponsiveContainer width="100%" height={Math.max(200, themeData.length * 36)}>
            <BarChart
              data={themeData}
              layout="vertical"
              margin={{ left: 10, right: 20 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="rgba(255,255,255,0.06)"
                horizontal={false}
              />
              <XAxis
                type="number"
                allowDecimals={false}
                tick={{ fontSize: 11, fill: "#D2D4D680" }}
                tickLine={false}
                axisLine={{ stroke: "rgba(255,255,255,0.1)" }}
              />
              <YAxis
                type="category"
                dataKey="theme"
                width={140}
                tick={{ fontSize: 11, fill: "#D2D4D6B0" }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip content={<ChartTooltip />} />
              <Bar
                dataKey="count"
                name="Occurrences"
                fill="#1FAF74"
                radius={[0, 4, 4, 0]}
                barSize={20}
              />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <p className="py-16 text-center font-body text-sm text-brand-silver/40">
            No themes extracted yet.
          </p>
        )}
      </ChartCard>
    </div>
  )
}
