import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Crown, Timer, Calendar, Trophy, Zap, Target, TrendingUp, Star, ArrowRight } from "lucide-react";

const features = [
  { icon: Timer, title: "Smart Study Timer", desc: "Pomodoro mode with XP rewards. Track every minute you study." },
  { icon: Calendar, title: "Study Planner", desc: "Visual calendar with color-coded tasks. Never miss a deadline." },
  { icon: Trophy, title: "Gamification", desc: "100 levels, rank tiers, badges, and daily missions to keep you going." },
  { icon: Zap, title: "XP & Levels", desc: "Earn XP for every study session and level up from Starter to Legend." },
  { icon: Target, title: "Daily Missions", desc: "Fresh missions every day. Complete them to earn coins and bonuses." },
  { icon: TrendingUp, title: "Progress Tracking", desc: "Subject-wise stats, streaks, and consistency scores." },
];

const ranks = [
  { level: "1-10", name: "Starter", color: "#A1A1AA" },
  { level: "11-20", name: "Learner", color: "#007AFF" },
  { level: "21-40", name: "Thinker", color: "#32D74B" },
  { level: "41-60", name: "Achiever", color: "#FFB000" },
  { level: "61-80", name: "Scholar", color: "#FF9F0A" },
  { level: "81-100", name: "Legend", color: "#FF3B30" },
];

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i = 0) => ({ opacity: 1, y: 0, transition: { delay: i * 0.1, duration: 0.5 } }),
};

export default function Landing() {
  return (
    <div style={{ background: "var(--bg-page)", color: "var(--text-primary)" }}>
      {/* Header */}
      <header
        className="fixed top-0 left-0 right-0 z-50 border-b"
        style={{ background: "rgba(5,5,5,0.85)", backdropFilter: "blur(20px)", borderColor: "rgba(255,255,255,0.08)" }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Crown size={22} className="text-[#FFB000]" />
            <span className="font-['Outfit'] font-black text-lg text-white tracking-tight">CrownQuest</span>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/login" className="text-sm text-[#A1A1AA] hover:text-white transition-colors font-medium" data-testid="landing-login-link">
              Sign In
            </Link>
            <Link
              to="/register"
              className="btn-amber px-4 py-1.5 rounded-md text-sm font-bold"
              data-testid="landing-register-link"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative min-h-screen flex items-center justify-center overflow-hidden pt-14">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `url(https://images.unsplash.com/photo-1762279388988-3f8abcc7dca2?crop=entropy&cs=srgb&fm=jpg&q=85)`,
            backgroundSize: "cover",
            backgroundPosition: "center",
            opacity: 0.15,
          }}
        />
        <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, rgba(5,5,5,0.4) 0%, rgba(5,5,5,0.9) 100%)" }} />

        <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 text-center py-24">
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border mb-8"
            style={{ borderColor: "rgba(255,176,0,0.3)", background: "rgba(255,176,0,0.08)" }}
          >
            <Star size={12} className="text-[#FFB000]" />
            <span className="text-xs font-['Outfit'] font-bold tracking-widest uppercase text-[#FFB000]">Level Up Your Studies</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="font-['Outfit'] font-black text-4xl sm:text-5xl lg:text-6xl tracking-tighter text-white leading-none mb-6"
          >
            Study Smarter.<br />
            <span className="text-[#FFB000]">Level Up Faster.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="text-base sm:text-lg text-[#A1A1AA] max-w-2xl mx-auto mb-10 font-['IBM_Plex_Sans']"
          >
            The gamified student productivity app that turns your study sessions into an epic quest. 
            Track time, plan goals, earn XP, and rise through 100 levels to become a Legend.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="flex flex-col sm:flex-row gap-3 justify-center"
          >
            <Link
              to="/register"
              className="btn-amber flex items-center justify-center gap-2 px-8 py-3 rounded-md text-base font-bold"
              data-testid="hero-cta-register"
            >
              Start Your Quest <ArrowRight size={18} />
            </Link>
            <Link
              to="/login"
              className="flex items-center justify-center gap-2 px-8 py-3 rounded-md text-base font-semibold border transition-colors"
              style={{ borderColor: "rgba(255,255,255,0.15)", color: "#A1A1AA" }}
              data-testid="hero-cta-login"
            >
              Sign In
            </Link>
          </motion.div>

          {/* Stats strip */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="flex flex-wrap justify-center gap-8 mt-16 pt-8 border-t"
            style={{ borderColor: "rgba(255,255,255,0.08)" }}
          >
            {[["100", "Levels"], ["XP", "System"], ["Daily", "Missions"], ["Streak", "Tracking"]].map(([val, label]) => (
              <div key={label} className="text-center">
                <div className="font-['Outfit'] font-black text-2xl text-[#FFB000]">{val}</div>
                <div className="text-xs text-[#52525B] uppercase tracking-widest">{label}</div>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-24 px-4 sm:px-6 max-w-7xl mx-auto" data-testid="features-section">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="text-center mb-16"
        >
          <p className="text-xs tracking-[0.2em] uppercase font-bold text-[#FFB000] mb-3">Features</p>
          <h2 className="font-['Outfit'] font-bold text-2xl sm:text-3xl lg:text-4xl tracking-tight text-white">
            Everything you need to excel
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              variants={fadeUp}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              custom={i * 0.5}
              className="card-hover p-6 rounded-md border"
              style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }}
              data-testid={`feature-card-${i}`}
            >
              <div className="w-10 h-10 rounded-md flex items-center justify-center mb-4" style={{ background: "rgba(255,176,0,0.1)" }}>
                <f.icon size={20} className="text-[#FFB000]" />
              </div>
              <h3 className="font-['Outfit'] font-bold text-lg text-white mb-2">{f.title}</h3>
              <p className="text-sm text-[#A1A1AA] leading-relaxed">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Rank Tiers */}
      <section className="py-24 px-4 sm:px-6 border-t" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
        <div className="max-w-4xl mx-auto text-center">
          <p className="text-xs tracking-[0.2em] uppercase font-bold text-[#FFB000] mb-3">Progression</p>
          <h2 className="font-['Outfit'] font-bold text-2xl sm:text-3xl tracking-tight text-white mb-12">
            Rise through the ranks
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            {ranks.map((r, i) => (
              <motion.div
                key={r.name}
                variants={fadeUp}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                custom={i * 0.5}
                className="p-4 rounded-md border text-center card-hover"
                style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.06)", borderTopColor: r.color, borderTopWidth: 2 }}
              >
                <Crown size={20} style={{ color: r.color }} className="mx-auto mb-2" />
                <div className="font-['Outfit'] font-bold text-sm text-white">{r.name}</div>
                <div className="text-xs text-[#52525B] mt-1">Lv. {r.level}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-24 px-4 sm:px-6 text-center border-t" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
          <Crown size={40} className="text-[#FFB000] mx-auto mb-6 pulse-glow" />
          <h2 className="font-['Outfit'] font-black text-2xl sm:text-3xl lg:text-4xl text-white mb-4">
            Ready to begin your quest?
          </h2>
          <p className="text-[#A1A1AA] mb-8 max-w-md mx-auto">
            Join thousands of students leveling up their academic performance.
          </p>
          <Link
            to="/register"
            className="btn-amber inline-flex items-center gap-2 px-8 py-3 rounded-md text-base font-bold"
            data-testid="footer-cta-register"
          >
            Create Free Account <ArrowRight size={18} />
          </Link>
        </motion.div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 sm:px-6 border-t text-center" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
        <div className="flex items-center justify-center gap-2 mb-2">
          <Crown size={16} className="text-[#FFB000]" />
          <span className="font-['Outfit'] font-bold text-sm text-white">CrownQuest</span>
        </div>
        <p className="text-xs text-[#52525B]">Your academic journey, gamified.</p>
      </footer>
    </div>
  );
}
