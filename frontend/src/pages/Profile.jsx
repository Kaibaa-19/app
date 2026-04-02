import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { Crown, User, Flame, Zap, Trophy, Clock, Edit3, Save, X } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const ax = () => axios.create({ withCredentials: true });

const RANK_TIERS_MAP = { Starter: "#A1A1AA", Learner: "#007AFF", Thinker: "#5AC8FA", Focused: "#34C759", Achiever: "#32D74B", Strategist: "#FFD60A", Scholar: "#FFB000", Expert: "#FF9F0A", Elite: "#FF6B00", Legend: "#FF3B30" };

export default function Profile() {
  const { user, refreshUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ username: "", profile_pic: "" });
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    ax().get(`${API}/users/profile`).then(r => {
      setProfile(r.data);
      setForm({ username: r.data.username || "", profile_pic: r.data.profile_pic || "" });
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await ax().put(`${API}/users/profile`, { username: form.username, profile_pic: form.profile_pic || null });
      toast.success("Profile updated!");
      setEditing(false);
      const res = await ax().get(`${API}/users/profile`);
      setProfile(res.data);
      refreshUser();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center"><Crown size={36} className="text-[#FFB000] pulse-glow" /></div>;
  }

  const rankColor = RANK_TIERS_MAP[profile?.rank_tier] || "#FFB000";
  const xpPct = profile ? Math.min((profile.xp_in_level / profile.xp_for_next_level) * 100, 100) : 0;
  const initials = profile?.username?.slice(0, 2).toUpperCase() || "??";

  const inputStyle = {
    background: "var(--bg-elevated)",
    border: "1px solid rgba(255,255,255,0.1)",
    color: "var(--text-primary)",
    borderRadius: "6px",
    padding: "8px 12px",
    width: "100%",
    fontSize: "14px",
    fontFamily: "'IBM Plex Sans', sans-serif",
    outline: "none",
  };

  return (
    <div className="min-h-screen px-4 sm:px-6 py-8 max-w-3xl mx-auto" data-testid="profile-page">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <p className="text-xs tracking-[0.2em] uppercase font-bold text-[#FFB000] mb-1">Profile</p>
        <h1 className="font-['Outfit'] font-black text-2xl sm:text-3xl text-white">Your Identity</h1>
      </motion.div>

      {/* Profile Card */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="p-6 rounded-md border mb-6"
        style={{ background: "var(--bg-surface)", borderColor: `${rankColor}25` }}
        data-testid="profile-card"
      >
        <div className="flex items-start gap-5 flex-wrap">
          {/* Avatar */}
          <div className="shrink-0">
            {profile?.profile_pic ? (
              <img
                src={profile.profile_pic}
                alt="Profile"
                className="w-20 h-20 rounded-md object-cover border-2"
                style={{ borderColor: rankColor }}
                data-testid="profile-avatar-img"
              />
            ) : (
              <div
                className="w-20 h-20 rounded-md flex items-center justify-center border-2 text-xl font-black"
                style={{ background: `${rankColor}15`, borderColor: rankColor, color: rankColor, fontFamily: "'Outfit', sans-serif" }}
                data-testid="profile-avatar-initials"
              >
                {initials}
              </div>
            )}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap mb-1">
              <h2 className="font-['Outfit'] font-black text-2xl text-white">{profile?.username}</h2>
              <span
                className="text-xs px-2 py-0.5 rounded-full font-bold"
                style={{ background: `${rankColor}20`, color: rankColor, border: `1px solid ${rankColor}40` }}
                data-testid="profile-rank-badge"
              >
                {profile?.rank_tier}
              </span>
            </div>
            <p className="text-sm text-[#52525B] mb-3">{profile?.email}</p>

            {/* XP Bar */}
            <div className="max-w-sm">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#A1A1AA]">Level {profile?.level}</span>
                <span style={{ color: rankColor }}>{profile?.xp_in_level} / {profile?.xp_for_next_level} XP</span>
              </div>
              <div className="h-2 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }}>
                <div className="h-full rounded-full xp-bar-fill transition-all duration-700" style={{ width: `${xpPct}%` }} data-testid="profile-xp-bar" />
              </div>
            </div>
          </div>

          {/* Edit button */}
          <button
            onClick={() => editing ? setEditing(false) : setEditing(true)}
            className="p-2 rounded-md border transition-colors hover:bg-white/5"
            style={{ borderColor: "rgba(255,255,255,0.1)", color: editing ? "#FF3B30" : "#A1A1AA" }}
            data-testid="profile-edit-toggle"
          >
            {editing ? <X size={16} /> : <Edit3 size={16} />}
          </button>
        </div>

        {/* Edit Form */}
        {editing && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            className="mt-6 pt-6 border-t space-y-4"
            style={{ borderColor: "rgba(255,255,255,0.08)" }}
            data-testid="profile-edit-form"
          >
            <div>
              <label className="text-xs text-[#A1A1AA] block mb-2 font-medium">Username</label>
              <input
                type="text"
                value={form.username}
                onChange={e => setForm(f => ({ ...f, username: e.target.value }))}
                style={inputStyle}
                placeholder="Your username"
                data-testid="profile-username-input"
              />
            </div>
            <div>
              <label className="text-xs text-[#A1A1AA] block mb-2 font-medium">Profile Picture URL</label>
              <input
                type="url"
                value={form.profile_pic}
                onChange={e => setForm(f => ({ ...f, profile_pic: e.target.value }))}
                style={inputStyle}
                placeholder="https://example.com/avatar.jpg"
                data-testid="profile-pic-input"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleSave}
                disabled={saving}
                className="btn-amber flex items-center gap-2 px-4 py-2 rounded-md text-sm font-bold"
                data-testid="profile-save-btn"
              >
                <Save size={14} /> {saving ? "Saving..." : "Save Changes"}
              </button>
              <button
                onClick={() => setEditing(false)}
                className="px-4 py-2 rounded-md border text-sm"
                style={{ borderColor: "rgba(255,255,255,0.1)", color: "#A1A1AA" }}
                data-testid="profile-cancel-btn"
              >
                Cancel
              </button>
            </div>
          </motion.div>
        )}
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: Crown, label: "Level", value: profile?.level || 1, color: "#FFB000" },
          { icon: Zap, label: "Total XP", value: (profile?.xp || 0).toLocaleString(), color: "#FFB000" },
          { icon: Flame, label: "Streak", value: `${profile?.streak || 0} days`, color: "#FF3B30" },
          { icon: Clock, label: "Study Hours", value: `${profile?.total_study_hours || 0}h`, color: "#007AFF" },
        ].map(s => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-4 rounded-md border text-center card-hover"
            style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }}
            data-testid={`profile-stat-${s.label}`}
          >
            <s.icon size={20} style={{ color: s.color }} className="mx-auto mb-2" />
            <div className="font-['Outfit'] font-black text-xl text-white">{s.value}</div>
            <div className="text-xs text-[#52525B] mt-0.5">{s.label}</div>
          </motion.div>
        ))}
      </div>

      {/* Badges */}
      {profile?.badges?.length > 0 && (
        <div className="mt-6 p-4 rounded-md border" style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }} data-testid="profile-badges">
          <h3 className="font-['Outfit'] font-semibold text-white mb-3 flex items-center gap-2">
            <Trophy size={16} className="text-[#FFB000]" /> Earned Badges
          </h3>
          <div className="flex flex-wrap gap-2">
            {profile.badges.map(badge => (
              <span
                key={badge}
                className="px-3 py-1.5 rounded-md border text-xs font-bold"
                style={{ background: "rgba(255,176,0,0.1)", borderColor: "rgba(255,176,0,0.3)", color: "#FFB000" }}
                data-testid={`profile-badge-${badge}`}
              >
                {badge}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Account Info */}
      <div className="mt-6 p-4 rounded-md border" style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }} data-testid="account-info">
        <h3 className="font-['Outfit'] font-semibold text-white mb-3 flex items-center gap-2">
          <User size={16} className="text-[#52525B]" /> Account Info
        </h3>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-[#52525B]">Email</span>
            <span className="text-[#A1A1AA]">{profile?.email}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#52525B]">Member since</span>
            <span className="text-[#A1A1AA]">{new Date(profile?.created_at).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#52525B]">Role</span>
            <span className="text-[#A1A1AA] capitalize">{profile?.role || "user"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
