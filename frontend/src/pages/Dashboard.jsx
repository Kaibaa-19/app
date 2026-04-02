import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import axios from "axios";
import { useAuth } from "@/context/AuthContext";
import { Crown, Flame, Clock, CheckCircle, Zap, Timer, Calendar, ArrowRight, TrendingUp } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const ax = () => axios.create({ withCredentials: true });

function XPBar({ current, max, level }) {
  const pct = max > 0 ? Math.min((current / max) * 100, 100) : 0;
  return (
    <div className="space-y-1" data-testid="xp-bar-container">
      <div className="flex justify-between items-center">
        <span className="text-xs text-[#52525B] font-['IBM_Plex_Sans']">Level {level}</span>
        <span className="text-xs text-[#A1A1AA]">{current} / {max} XP</span>
      </div>
      <div className="h-2 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }}>
        <div
          className="h-full rounded-full xp-bar-fill transition-all duration-700"
          style={{ width: `${pct}%` }}
          data-testid="xp-bar-fill"
        />
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, sub, color = "#FFB000", testid }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="card-hover p-4 rounded-md border"
      style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }}
      data-testid={testid}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="w-8 h-8 rounded-md flex items-center justify-center" style={{ background: `${color}18` }}>
          <Icon size={16} style={{ color }} />
        </div>
      </div>
      <div className="font-['Outfit'] font-black text-2xl text-white">{value}</div>
      <div className="text-xs text-[#A1A1AA] mt-0.5">{label}</div>
      {sub && <div className="text-xs text-[#52525B] mt-1">{sub}</div>}
    </motion.div>
  );
}

function MissionItem({ mission, onRefresh }) {
  const pct = mission.target > 0 ? Math.min((mission.current / mission.target) * 100, 100) : 0;
  const done = mission.completed || mission.current >= mission.target;

  return (
    <div
      className="flex items-center gap-3 p-3 rounded-md border"
      style={{ background: done ? "rgba(50,215,75,0.05)" : "var(--bg-elevated)", borderColor: done ? "rgba(50,215,75,0.2)" : "rgba(255,255,255,0.06)" }}
      data-testid={`mission-item-${mission._id}`}
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-sm font-medium text-white truncate">{mission.title}</span>
          {done && <CheckCircle size={14} className="text-[#32D74B] shrink-0" />}
        </div>
        <div className="h-1.5 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }}>
          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: done ? "#32D74B" : "#FFB000" }} />
        </div>
        <div className="flex justify-between mt-1">
          <span className="text-xs text-[#52525B]">{mission.current}/{mission.target}</span>
          <span className="text-xs text-[#FFB000]">+{mission.reward_xp} XP</span>
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [timerStats, setTimerStats] = useState(null);
  const [missions, setMissions] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [recentSessions, setRecentSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const today = new Date().toISOString().split("T")[0];
    Promise.all([
      ax().get(`${API}/gamification/stats`),
      ax().get(`${API}/timer/stats`),
      ax().get(`${API}/gamification/missions`),
      ax().get(`${API}/planner/tasks?date=${today}`),
      ax().get(`${API}/timer/sessions?limit=5`),
    ]).then(([s, ts, m, t, rs]) => {
      setStats(s.data);
      setTimerStats(ts.data);
      setMissions(m.data);
      setTasks(t.data);
      setRecentSessions(rs.data);
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Crown size={36} className="text-[#FFB000] pulse-glow" />
      </div>
    );
  }

  const todayMin = timerStats?.today_minutes || 0;
  const completedToday = tasks.filter(t => t.status === "completed").length;

  return (
    <div className="min-h-screen px-4 sm:px-6 py-8 max-w-7xl mx-auto" data-testid="dashboard-page">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <p className="text-xs tracking-[0.2em] uppercase font-bold text-[#FFB000] mb-1">Dashboard</p>
        <h1 className="font-['Outfit'] font-black text-2xl sm:text-3xl text-white">
          Welcome back, {user?.username}
        </h1>
        <p className="text-sm text-[#A1A1AA] mt-1">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p>

        {/* XP Bar */}
        {stats && (
          <div className="mt-4 p-4 rounded-md border max-w-md" style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }}>
            <div className="flex items-center gap-3 mb-3">
              <Crown size={18} className="text-[#FFB000]" />
              <span className="font-['Outfit'] font-bold text-sm text-white">
                {stats.rank_tier} · Level {stats.level}
              </span>
            </div>
            <XPBar current={stats.xp_in_level} max={stats.xp_for_next_level} level={stats.level} />
          </div>
        )}
      </motion.div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
        <StatCard icon={Clock} label="Today's Study" value={`${todayMin}m`} sub={`${Math.floor(todayMin / 60)}h ${todayMin % 60}m`} color="#007AFF" testid="stat-today-study" />
        <StatCard icon={Flame} label="Day Streak" value={stats?.streak || 0} sub="Keep it going!" color="#FF3B30" testid="stat-streak" />
        <StatCard icon={CheckCircle} label="Tasks Done" value={`${completedToday}/${tasks.length}`} sub="Today" color="#32D74B" testid="stat-tasks-done" />
        <StatCard icon={Zap} label="Total XP" value={stats?.xp || 0} sub={`${stats?.coins || 0} coins`} color="#FFB000" testid="stat-total-xp" />
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Daily Missions */}
        <div className="lg:col-span-2">
          <div
            className="p-4 rounded-md border"
            style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }}
            data-testid="daily-missions-widget"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-['Outfit'] font-semibold text-white flex items-center gap-2">
                <TrendingUp size={16} className="text-[#FFB000]" /> Daily Missions
              </h3>
              <span className="text-xs text-[#52525B]">{missions.filter(m => m.completed).length}/{missions.length} done</span>
            </div>
            <div className="space-y-2">
              {missions.length === 0 ? (
                <p className="text-sm text-[#52525B] text-center py-4">No missions today</p>
              ) : (
                missions.map(m => <MissionItem key={m._id} mission={m} onRefresh={() => {}} />)
              )}
            </div>
          </div>

          {/* Today's Tasks */}
          <div
            className="mt-4 p-4 rounded-md border"
            style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }}
            data-testid="todays-tasks-widget"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-['Outfit'] font-semibold text-white flex items-center gap-2">
                <Calendar size={16} className="text-[#007AFF]" /> Today's Tasks
              </h3>
              <Link to="/planner" className="text-xs text-[#FFB000] flex items-center gap-1 hover:underline">
                View All <ArrowRight size={12} />
              </Link>
            </div>
            {tasks.length === 0 ? (
              <p className="text-sm text-[#52525B] text-center py-4">No tasks for today. <Link to="/planner" className="text-[#FFB000] hover:underline">Add some!</Link></p>
            ) : (
              <div className="space-y-2">
                {tasks.slice(0, 5).map(task => (
                  <div
                    key={task._id}
                    className="flex items-center gap-3 p-2.5 rounded-md"
                    style={{ background: "var(--bg-elevated)" }}
                    data-testid={`task-item-${task._id}`}
                  >
                    <div
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ background: task.status === "completed" ? "#32D74B" : task.status === "in_progress" ? "#FFB000" : "#52525B" }}
                    />
                    <span className="text-sm text-white flex-1 truncate">{task.title}</span>
                    <span className="text-xs text-[#52525B] shrink-0">{task.subject}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Panel */}
        <div className="space-y-4">
          {/* Quick Actions */}
          <div
            className="p-4 rounded-md border"
            style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }}
            data-testid="quick-actions-widget"
          >
            <h3 className="font-['Outfit'] font-semibold text-white mb-3">Quick Actions</h3>
            <div className="space-y-2">
              <Link to="/timer" className="btn-amber flex items-center gap-2 px-4 py-2.5 rounded-md text-sm font-bold w-full justify-center" data-testid="quick-start-timer">
                <Timer size={15} /> Start Study Session
              </Link>
              <Link to="/planner" className="flex items-center gap-2 px-4 py-2.5 rounded-md text-sm font-semibold w-full justify-center border transition-colors hover:bg-white/5"
                style={{ borderColor: "rgba(255,255,255,0.1)", color: "#A1A1AA" }}
                data-testid="quick-open-planner">
                <Calendar size={15} /> Open Planner
              </Link>
              <Link to="/gamification" className="flex items-center gap-2 px-4 py-2.5 rounded-md text-sm font-semibold w-full justify-center border transition-colors hover:bg-white/5"
                style={{ borderColor: "rgba(255,255,255,0.1)", color: "#A1A1AA" }}
                data-testid="quick-view-progress">
                <Crown size={15} /> View Progress
              </Link>
            </div>
          </div>

          {/* Week Stats */}
          {timerStats && (
            <div
              className="p-4 rounded-md border"
              style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }}
              data-testid="week-stats-widget"
            >
              <h3 className="font-['Outfit'] font-semibold text-white mb-3">This Week</h3>
              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#A1A1AA]">Study Time</span>
                    <span className="text-white font-medium">{Math.floor(timerStats.week_minutes / 60)}h {timerStats.week_minutes % 60}m</span>
                  </div>
                </div>
                {timerStats.subjects?.slice(0, 3).map(s => (
                  <div key={s.subject}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[#A1A1AA] truncate">{s.subject}</span>
                      <span className="text-[#52525B]">{s.minutes}m</span>
                    </div>
                    <div className="h-1 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }}>
                      <div className="h-full rounded-full" style={{ width: `${Math.min((s.minutes / Math.max(timerStats.week_minutes, 1)) * 100, 100)}%`, background: "#007AFF" }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recent Sessions */}
          <div
            className="p-4 rounded-md border"
            style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }}
            data-testid="recent-sessions-widget"
          >
            <h3 className="font-['Outfit'] font-semibold text-white mb-3">Recent Sessions</h3>
            {recentSessions.length === 0 ? (
              <p className="text-xs text-[#52525B] text-center py-2">No sessions yet</p>
            ) : (
              <div className="space-y-2">
                {recentSessions.map(s => (
                  <div key={s._id} className="flex items-center justify-between text-xs">
                    <span className="text-[#A1A1AA] truncate">{s.subject}</span>
                    <span className="text-[#52525B] shrink-0 ml-2">{s.duration_minutes}m</span>
                  </div>
                ))}
              </div>
            )}
            <Link to="/timer" className="mt-3 text-xs text-[#FFB000] flex items-center gap-1 hover:underline">
              Start studying <ArrowRight size={11} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
