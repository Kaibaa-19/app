import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import { Crown, Flame, Zap, Trophy, Target, CheckCircle, Star, Shield, Award } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const ax = () => axios.create({ withCredentials: true });

const RANK_TIERS = [
  { name: "Starter", levels: "1-10", color: "#A1A1AA", min: 1, max: 10 },
  { name: "Learner", levels: "11-20", color: "#007AFF", min: 11, max: 20 },
  { name: "Thinker", levels: "21-30", color: "#5AC8FA", min: 21, max: 30 },
  { name: "Focused", levels: "31-40", color: "#34C759", min: 31, max: 40 },
  { name: "Achiever", levels: "41-50", color: "#32D74B", min: 41, max: 50 },
  { name: "Strategist", levels: "51-60", color: "#FFD60A", min: 51, max: 60 },
  { name: "Scholar", levels: "61-70", color: "#FFB000", min: 61, max: 70 },
  { name: "Expert", levels: "71-80", color: "#FF9F0A", min: 71, max: 80 },
  { name: "Elite", levels: "81-90", color: "#FF6B00", min: 81, max: 90 },
  { name: "Legend", levels: "91-100", color: "#FF3B30", min: 91, max: 100 },
];

const BADGE_CONFIG = {
  "First Decade": { icon: Star, color: "#007AFF", desc: "Reached Level 10" },
  "Quarter Century": { icon: Shield, color: "#32D74B", desc: "Reached Level 25" },
  "Half Century": { icon: Trophy, color: "#FFB000", desc: "Reached Level 50" },
  "Elite Scholar": { icon: Award, color: "#FF6B00", desc: "Reached Level 75" },
  "Legend": { icon: Crown, color: "#FF3B30", desc: "Reached Level 100" },
};

function MissionCard({ mission }) {
  const pct = mission.target > 0 ? Math.min((mission.current / mission.target) * 100, 100) : 0;
  const done = mission.completed || mission.current >= mission.target;
  return (
    <div
      className="p-4 rounded-md border"
      style={{ background: done ? "rgba(50,215,75,0.05)" : "var(--bg-elevated)", borderColor: done ? "rgba(50,215,75,0.2)" : "rgba(255,255,255,0.06)" }}
      data-testid={`gamification-mission-${mission._id}`}
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-semibold text-white">{mission.title}</h4>
            {done && <CheckCircle size={14} className="text-[#32D74B] shrink-0" />}
          </div>
          <p className="text-xs text-[#52525B] mt-0.5">{mission.description}</p>
        </div>
        <div className="ml-3 text-right shrink-0">
          <span className="text-xs font-bold text-[#FFB000]">+{mission.reward_xp} XP</span>
          <div className="text-xs text-[#52525B]">{mission.reward_coins} coins</div>
        </div>
      </div>
      <div className="mt-3">
        <div className="flex justify-between text-xs text-[#52525B] mb-1">
          <span>{mission.current}/{mission.target}</span>
          <span>{Math.round(pct)}%</span>
        </div>
        <div className="h-1.5 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }}>
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${pct}%`, background: done ? "#32D74B" : "#FFB000", boxShadow: done ? "0 0 6px rgba(50,215,75,0.5)" : "0 0 6px rgba(255,176,0,0.4)" }}
          />
        </div>
      </div>
    </div>
  );
}

export default function Gamification() {
  const [stats, setStats] = useState(null);
  const [missions, setMissions] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [tab, setTab] = useState("overview");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [s, m, lb] = await Promise.all([
        ax().get(`${API}/gamification/stats`),
        ax().get(`${API}/gamification/missions`),
        ax().get(`${API}/gamification/leaderboard`),
      ]);
      setStats(s.data);
      setMissions(m.data);
      setLeaderboard(lb.data);
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center"><Crown size={36} className="text-[#FFB000] pulse-glow" /></div>;
  }

  const currentRank = RANK_TIERS.find(r => stats?.level >= r.min && stats?.level <= r.max) || RANK_TIERS[0];
  const xpPct = stats ? Math.min((stats.xp_in_level / stats.xp_for_next_level) * 100, 100) : 0;

  return (
    <div className="min-h-screen px-4 sm:px-6 py-8 max-w-7xl mx-auto" data-testid="gamification-page">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
        <p className="text-xs tracking-[0.2em] uppercase font-bold text-[#FFB000] mb-1">Progress</p>
        <h1 className="font-['Outfit'] font-black text-2xl sm:text-3xl text-white">Your Quest Progress</h1>
      </motion.div>

      {/* Tabs */}
      <div className="flex gap-1 rounded-md border overflow-hidden max-w-xs mb-6" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
        {["overview", "missions", "leaderboard"].map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className="flex-1 py-2 text-xs font-bold capitalize transition-colors"
            style={{ background: tab === t ? "#FFB000" : "transparent", color: tab === t ? "#000" : "#A1A1AA", fontFamily: "'Outfit', sans-serif" }}
            data-testid={`gamification-tab-${t}`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="space-y-6">
          {/* Level Card */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-6 rounded-md border"
            style={{ background: "var(--bg-surface)", borderColor: `${currentRank.color}30` }}
            data-testid="level-card"
          >
            <div className="flex items-start justify-between flex-wrap gap-4">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-12 h-12 rounded-md flex items-center justify-center" style={{ background: `${currentRank.color}20`, border: `1px solid ${currentRank.color}40` }}>
                    <Crown size={24} style={{ color: currentRank.color }} />
                  </div>
                  <div>
                    <div className="text-xs font-bold uppercase tracking-widest mb-0.5" style={{ color: currentRank.color }}>{currentRank.name}</div>
                    <div className="font-['Outfit'] font-black text-3xl text-white">Level {stats?.level}</div>
                  </div>
                </div>
              </div>
              <div className="flex gap-4">
                <div className="text-center">
                  <Flame size={20} className="text-[#FF3B30] mx-auto mb-1" />
                  <div className="font-['Outfit'] font-black text-xl text-white">{stats?.streak}</div>
                  <div className="text-xs text-[#52525B]">day streak</div>
                </div>
                <div className="text-center">
                  <Zap size={20} className="text-[#FFB000] mx-auto mb-1" />
                  <div className="font-['Outfit'] font-black text-xl text-white">{stats?.xp}</div>
                  <div className="text-xs text-[#52525B]">total XP</div>
                </div>
                <div className="text-center">
                  <Trophy size={20} className="text-[#007AFF] mx-auto mb-1" />
                  <div className="font-['Outfit'] font-black text-xl text-white">{stats?.coins}</div>
                  <div className="text-xs text-[#52525B]">coins</div>
                </div>
              </div>
            </div>

            {/* XP Bar */}
            <div className="mt-6">
              <div className="flex justify-between text-xs mb-2">
                <span className="text-[#A1A1AA]">Progress to Level {(stats?.level || 1) + 1}</span>
                <span className="text-[#FFB000] font-bold">{stats?.xp_in_level} / {stats?.xp_for_next_level} XP</span>
              </div>
              <div className="h-3 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }}>
                <div
                  className="h-full rounded-full xp-bar-fill transition-all duration-700"
                  style={{ width: `${xpPct}%` }}
                  data-testid="gamification-xp-bar"
                />
              </div>
            </div>
          </motion.div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Study Hours", value: `${stats?.total_study_hours || 0}h`, icon: Trophy, color: "#007AFF" },
              { label: "Day Streak", value: stats?.streak || 0, icon: Flame, color: "#FF3B30" },
              { label: "Badges", value: stats?.badges?.length || 0, icon: Award, color: "#32D74B" },
              { label: "Level", value: stats?.level || 1, icon: Crown, color: "#FFB000" },
            ].map(s => (
              <div key={s.label} className="p-4 rounded-md border text-center card-hover" style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }} data-testid={`stat-card-${s.label}`}>
                <s.icon size={20} style={{ color: s.color }} className="mx-auto mb-2" />
                <div className="font-['Outfit'] font-black text-2xl text-white">{s.value}</div>
                <div className="text-xs text-[#52525B] mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>

          {/* Rank Progression */}
          <div className="p-4 rounded-md border" style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }} data-testid="rank-progression">
            <h3 className="font-['Outfit'] font-semibold text-white mb-4">Rank Progression</h3>
            <div className="flex gap-1 overflow-x-auto pb-2">
              {RANK_TIERS.map(r => {
                const isCurrentRank = stats?.level >= r.min && stats?.level <= r.max;
                const isPast = stats?.level > r.max;
                return (
                  <div
                    key={r.name}
                    className="flex-1 min-w-0 p-2 rounded-md text-center border transition-all"
                    style={{
                      borderColor: isCurrentRank ? r.color : "rgba(255,255,255,0.04)",
                      background: isCurrentRank ? `${r.color}15` : isPast ? "rgba(50,215,75,0.05)" : "var(--bg-elevated)",
                    }}
                    data-testid={`rank-tier-${r.name}`}
                  >
                    <Crown size={12} style={{ color: isCurrentRank ? r.color : isPast ? "#32D74B" : "#52525B" }} className="mx-auto mb-1" />
                    <div className="text-xs font-bold truncate" style={{ color: isCurrentRank ? r.color : isPast ? "#32D74B" : "#52525B" }}>{r.name}</div>
                    <div className="text-xs" style={{ color: "#52525B", fontSize: "10px" }}>{r.levels}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Badges */}
          <div className="p-4 rounded-md border" style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }} data-testid="badges-section">
            <h3 className="font-['Outfit'] font-semibold text-white mb-4">Badges</h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {Object.entries(BADGE_CONFIG).map(([name, cfg]) => {
                const earned = stats?.badges?.includes(name);
                return (
                  <div
                    key={name}
                    className="p-3 rounded-md border text-center"
                    style={{
                      background: earned ? `${cfg.color}15` : "var(--bg-elevated)",
                      borderColor: earned ? `${cfg.color}40` : "rgba(255,255,255,0.04)",
                      opacity: earned ? 1 : 0.5,
                    }}
                    data-testid={`badge-${name}`}
                  >
                    <cfg.icon size={20} style={{ color: earned ? cfg.color : "#52525B" }} className="mx-auto mb-2" />
                    <div className="text-xs font-bold text-white truncate">{name}</div>
                    <div className="text-xs text-[#52525B] mt-0.5">{cfg.desc}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === "missions" && (
        <div className="space-y-3" data-testid="missions-tab">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-['Outfit'] font-semibold text-white">Today's Missions</h3>
            <span className="text-xs text-[#52525B]">{missions.filter(m => m.completed).length}/{missions.length} completed</span>
          </div>
          {missions.length === 0 ? (
            <p className="text-sm text-[#52525B] text-center py-12">No missions available</p>
          ) : (
            missions.map(m => <MissionCard key={m._id} mission={m} />)
          )}
        </div>
      )}

      {tab === "leaderboard" && (
        <div data-testid="leaderboard-tab">
          <div className="p-4 rounded-md border" style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }}>
            <h3 className="font-['Outfit'] font-semibold text-white mb-4">Global Leaderboard</h3>
            {leaderboard.length === 0 ? (
              <p className="text-sm text-[#52525B] text-center py-8">No data yet</p>
            ) : (
              <div className="space-y-2">
                {leaderboard.map((u, i) => (
                  <div
                    key={u.username}
                    className="flex items-center gap-3 p-3 rounded-md border"
                    style={{
                      background: u.is_me ? "rgba(255,176,0,0.08)" : "var(--bg-elevated)",
                      borderColor: u.is_me ? "rgba(255,176,0,0.3)" : "rgba(255,255,255,0.06)",
                    }}
                    data-testid={`leaderboard-row-${u.rank}`}
                  >
                    <div
                      className="w-7 h-7 rounded-md flex items-center justify-center text-xs font-black"
                      style={{
                        background: i === 0 ? "rgba(255,215,0,0.2)" : i === 1 ? "rgba(192,192,192,0.2)" : i === 2 ? "rgba(205,127,50,0.2)" : "rgba(255,255,255,0.04)",
                        color: i === 0 ? "#FFD700" : i === 1 ? "#C0C0C0" : i === 2 ? "#CD7F32" : "#52525B",
                        fontFamily: "'Outfit', sans-serif",
                      }}
                    >
                      {u.rank}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white truncate">{u.username}</span>
                        {u.is_me && <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: "rgba(255,176,0,0.15)", color: "#FFB000" }}>You</span>}
                      </div>
                      <div className="text-xs text-[#52525B]">{u.rank_tier} · Lv.{u.level}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold text-[#FFB000]">{u.xp.toLocaleString()}</div>
                      <div className="text-xs text-[#52525B]">XP</div>
                    </div>
                    <div className="text-right">
                      <div className="flex items-center gap-1">
                        <Flame size={12} className="text-[#FF3B30]" />
                        <span className="text-xs text-[#A1A1AA]">{u.streak}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
