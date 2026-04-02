import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { Clock, Flame, Zap, Crown, CheckCircle, BookOpen, TrendingUp, BarChart2 } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const ax = () => axios.create({ withCredentials: true });

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="px-3 py-2 rounded-md border" style={{ background: "#121212", borderColor: "rgba(255,255,255,0.1)" }}>
        <p className="text-xs text-[#A1A1AA]">{label}</p>
        <p className="text-sm font-bold text-[#FFB000]">{payload[0].value}h</p>
      </div>
    );
  }
  return null;
};

function StatCard({ icon: Icon, label, value, sub, color }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-4 rounded-md border card-hover"
      style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }}
    >
      <div className="w-8 h-8 rounded-md flex items-center justify-center mb-3" style={{ background: `${color}18` }}>
        <Icon size={16} style={{ color }} />
      </div>
      <div className="font-['Outfit'] font-black text-2xl text-white">{value}</div>
      <div className="text-xs text-[#A1A1AA] mt-0.5">{label}</div>
      {sub && <div className="text-xs text-[#52525B] mt-1">{sub}</div>}
    </motion.div>
  );
}

export default function Analytics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState("week");

  const load = useCallback(async () => {
    try {
      const { data: d } = await ax().get(`${API}/analytics/overview`);
      setData(d);
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Crown size={36} className="text-[#FFB000] pulse-glow" /></div>;

  const xpPct = data ? Math.min((data.level_info?.xp_in_level / data.level_info?.xp_for_next_level) * 100, 100) : 0;
  const totalSubjectMin = data?.subjects?.reduce((acc, s) => acc + s.minutes, 0) || 1;

  const periodMinutes = period === "today" ? data?.today_minutes : period === "week" ? data?.week_minutes : period === "month" ? data?.month_minutes : data?.total_minutes;
  const periodHours = Math.floor((periodMinutes || 0) / 60);
  const periodMins = (periodMinutes || 0) % 60;

  return (
    <div className="min-h-screen px-4 sm:px-6 py-8 max-w-6xl mx-auto" data-testid="analytics-page">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
        <p className="text-xs tracking-[0.2em] uppercase font-bold text-[#FFB000] mb-1">Analytics</p>
        <h1 className="font-['Outfit'] font-black text-2xl sm:text-3xl text-white">Study Insights</h1>
      </motion.div>

      {/* Period Toggle */}
      <div className="flex rounded-md border overflow-hidden max-w-xs mb-8" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
        {["today", "week", "month", "all"].map(p => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            className="flex-1 py-2 text-xs font-bold capitalize transition-colors"
            style={{ background: period === p ? "#FFB000" : "transparent", color: period === p ? "#000" : "#A1A1AA", fontFamily: "'Outfit', sans-serif" }}
            data-testid={`period-${p}`}
          >
            {p === "all" ? "All Time" : p.charAt(0).toUpperCase() + p.slice(1)}
          </button>
        ))}
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
        <StatCard icon={Clock} label="Study Time" value={`${periodHours}h ${periodMins}m`} sub={`${period === "today" ? "today" : period === "week" ? "this week" : period === "month" ? "this month" : "total"}`} color="#007AFF" />
        <StatCard icon={Flame} label="Day Streak" value={`${data?.streak || 0}d`} sub="consecutive days" color="#FF3B30" />
        <StatCard icon={CheckCircle} label="Tasks Done" value={`${data?.completed_tasks || 0}/${data?.total_tasks || 0}`} sub={`${data?.total_tasks ? Math.round((data.completed_tasks / data.total_tasks) * 100) : 0}% completion`} color="#32D74B" />
        <StatCard icon={TrendingUp} label="Sessions" value={data?.total_sessions || 0} sub="total sessions" color="#FFB000" />
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Charts */}
        <div className="lg:col-span-2 space-y-6">
          {/* Daily Study Chart */}
          <div className="p-4 rounded-md border" style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }} data-testid="daily-chart">
            <div className="flex items-center gap-2 mb-4">
              <BarChart2 size={15} className="text-[#FFB000]" />
              <h3 className="font-['Outfit'] font-semibold text-white">Daily Study (Last 7 Days)</h3>
            </div>
            {data?.daily_data && data.daily_data.some(d => d.hours > 0) ? (
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={data.daily_data} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                  <XAxis dataKey="day" tick={{ fill: "#52525B", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#52525B", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(255,176,0,0.05)" }} />
                  <Bar dataKey="hours" radius={[3, 3, 0, 0]}>
                    {data.daily_data.map((entry, i) => (
                      <Cell key={i} fill={entry.hours > 0 ? "#FFB000" : "rgba(255,255,255,0.06)"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-40 flex items-center justify-center">
                <p className="text-sm text-[#52525B]">No study sessions this week yet</p>
              </div>
            )}
          </div>

          {/* Subject Breakdown */}
          <div className="p-4 rounded-md border" style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }} data-testid="subject-breakdown">
            <div className="flex items-center gap-2 mb-4">
              <BookOpen size={15} className="text-[#007AFF]" />
              <h3 className="font-['Outfit'] font-semibold text-white">Subject Breakdown</h3>
            </div>
            {data?.subjects?.length === 0 ? (
              <p className="text-sm text-[#52525B] text-center py-4">No subject data yet</p>
            ) : (
              <div className="space-y-3">
                {data?.subjects?.slice(0, 8).map((s, i) => {
                  const pct = Math.min((s.minutes / totalSubjectMin) * 100, 100);
                  const colors = ["#FFB000","#007AFF","#32D74B","#FF9F0A","#5AC8FA","#FF3B30","#FFD60A","#A1A1AA"];
                  const color = colors[i % colors.length];
                  return (
                    <div key={s.subject} data-testid={`subject-bar-${s.subject}`}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-[#A1A1AA]">{s.subject}</span>
                        <span style={{ color }} className="font-medium">{Math.floor(s.minutes / 60)}h {s.minutes % 60}m</span>
                      </div>
                      <div className="h-2 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }}>
                        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: color }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Level + XP */}
        <div className="space-y-4">
          {/* Level Progress */}
          <div className="p-4 rounded-md border" style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }} data-testid="level-progress-card">
            <div className="flex items-center gap-2 mb-4">
              <Crown size={15} className="text-[#FFB000]" />
              <h3 className="font-['Outfit'] font-semibold text-white">Level Progress</h3>
            </div>
            <div className="text-center mb-4">
              <div className="font-['Outfit'] font-black text-5xl text-white mb-1">{data?.level}</div>
              <div className="text-xs font-bold uppercase tracking-widest text-[#FFB000]">{data?.rank_tier}</div>
            </div>
            <div>
              <div className="flex justify-between text-xs mb-2">
                <span className="text-[#A1A1AA]">XP Progress</span>
                <span className="text-[#FFB000]">{data?.level_info?.xp_in_level} / {data?.level_info?.xp_for_next_level}</span>
              </div>
              <div className="h-3 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }}>
                <div className="h-full rounded-full xp-bar-fill transition-all duration-700" style={{ width: `${xpPct}%` }} data-testid="analytics-xp-bar" />
              </div>
            </div>
          </div>

          {/* Quick Stats */}
          <div className="p-4 rounded-md border" style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }} data-testid="quick-stats-card">
            <h3 className="font-['Outfit'] font-semibold text-white mb-3">Quick Stats</h3>
            <div className="space-y-3">
              {[
                { label: "Total XP", value: (data?.xp || 0).toLocaleString(), color: "#FFB000", icon: Zap },
                { label: "Total Coins", value: data?.coins || 0, color: "#FFD60A", icon: Crown },
                { label: "Total Hours", value: `${data?.total_study_hours || 0}h`, color: "#007AFF", icon: Clock },
                { label: "Sessions", value: data?.total_sessions || 0, color: "#32D74B", icon: TrendingUp },
              ].map(s => (
                <div key={s.label} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <s.icon size={13} style={{ color: s.color }} />
                    <span className="text-xs text-[#A1A1AA]">{s.label}</span>
                  </div>
                  <span className="text-sm font-bold text-white">{s.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Task Completion */}
          <div className="p-4 rounded-md border" style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }} data-testid="task-completion-card">
            <h3 className="font-['Outfit'] font-semibold text-white mb-3">Task Completion</h3>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-[#A1A1AA]">{data?.completed_tasks} / {data?.total_tasks} completed</span>
              <span className="text-sm font-bold text-[#32D74B]">{data?.total_tasks ? Math.round((data.completed_tasks / data.total_tasks) * 100) : 0}%</span>
            </div>
            <div className="h-2 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }}>
              <div className="h-full rounded-full transition-all duration-700" style={{ width: `${data?.total_tasks ? (data.completed_tasks / data.total_tasks) * 100 : 0}%`, background: "#32D74B", boxShadow: "0 0 6px rgba(50,215,75,0.4)" }} data-testid="task-completion-bar" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
