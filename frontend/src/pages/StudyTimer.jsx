import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import { toast } from "sonner";
import { Timer, Play, Pause, RotateCcw, Plus, Coffee, BookOpen, ChevronDown } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const ax = () => axios.create({ withCredentials: true });

const SUBJECTS = ["Mathematics", "Physics", "Chemistry", "Biology", "History", "English", "Computer Science", "Economics", "Geography", "Other"];
const POMODORO_WORK = 25 * 60;
const POMODORO_BREAK = 5 * 60;

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function StudyTimer() {
  const [mode, setMode] = useState("regular"); // regular | pomodoro
  const [phase, setPhase] = useState("work"); // work | break
  const [running, setRunning] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [pomSeconds, setPomSeconds] = useState(POMODORO_WORK);
  const [subject, setSubject] = useState("Mathematics");
  const [customSubject, setCustomSubject] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [saving, setSaving] = useState(false);
  const [showSubjectMenu, setShowSubjectMenu] = useState(false);
  const intervalRef = useRef(null);
  const startTimeRef = useRef(null);

  const loadSessions = useCallback(async () => {
    try {
      const { data } = await ax().get(`${API}/timer/sessions?limit=10`);
      setSessions(data);
    } catch {}
  }, []);

  useEffect(() => { loadSessions(); }, [loadSessions]);

  useEffect(() => {
    if (running) {
      if (!startTimeRef.current) startTimeRef.current = Date.now() - (seconds * 1000);
      intervalRef.current = setInterval(() => {
        if (mode === "regular") {
          setSeconds(s => s + 1);
        } else {
          setPomSeconds(s => {
            if (s <= 1) {
              if (phase === "work") {
                setPhase("break");
                return POMODORO_BREAK;
              } else {
                setPhase("work");
                return POMODORO_WORK;
              }
            }
            return s - 1;
          });
        }
      }, 1000);
    } else {
      clearInterval(intervalRef.current);
    }
    return () => clearInterval(intervalRef.current);
  }, [running, mode, phase]);

  const handleStart = () => {
    if (!running) startTimeRef.current = Date.now() - (seconds * 1000);
    setRunning(r => !r);
  };

  const handleReset = () => {
    setRunning(false);
    setSeconds(0);
    setPomSeconds(phase === "work" ? POMODORO_WORK : POMODORO_BREAK);
    startTimeRef.current = null;
  };

  const handleSave = async () => {
    const mins = mode === "regular" ? Math.floor(seconds / 60) : Math.floor((POMODORO_WORK - pomSeconds) / 60);
    if (mins < 1) { toast.error("Study at least 1 minute to save a session"); return; }
    setSaving(true);
    setRunning(false);
    try {
      const { data } = await ax().post(`${API}/timer/sessions`, {
        subject,
        duration_minutes: mode === "regular" ? Math.floor(seconds / 60) : 25,
        session_type: mode,
      });
      toast.success(`Session saved! +${data.xp_earned} XP earned`);
      setSeconds(0);
      setPomSeconds(POMODORO_WORK);
      setPhase("work");
      startTimeRef.current = null;
      loadSessions();
    } catch (err) {
      toast.error("Failed to save session");
    } finally {
      setSaving(false);
    }
  };

  const isPomodoro = mode === "pomodoro";
  const isPomodoroBreak = isPomodoro && phase === "break";
  const displaySeconds = isPomodoro ? pomSeconds : seconds;
  const timerColor = isPomodoroBreak ? "#32D74B" : running && isPomodoro ? "#FF3B30" : "#FFB000";

  return (
    <div className="min-h-screen px-4 sm:px-6 py-8 max-w-5xl mx-auto" data-testid="study-timer-page">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <p className="text-xs tracking-[0.2em] uppercase font-bold text-[#FFB000] mb-1">Study Timer</p>
        <h1 className="font-['Outfit'] font-black text-2xl sm:text-3xl text-white">Focus & Track</h1>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Timer Card */}
        <div className="lg:col-span-2">
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4 }}
            className="p-6 rounded-md border text-center"
            style={{
              background: "var(--bg-surface)",
              borderColor: running ? `${timerColor}40` : "rgba(255,255,255,0.08)",
              boxShadow: running ? `0 0 30px ${timerColor}15` : "none",
            }}
            data-testid="timer-card"
          >
            {/* Mode Toggle */}
            <div className="flex rounded-md border overflow-hidden mb-6 max-w-xs mx-auto" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
              {["regular", "pomodoro"].map(m => (
                <button
                  key={m}
                  onClick={() => { setMode(m); handleReset(); }}
                  className="flex-1 py-2 text-xs font-bold transition-colors"
                  style={{
                    background: mode === m ? "#FFB000" : "transparent",
                    color: mode === m ? "#000" : "#A1A1AA",
                    fontFamily: "'Outfit', sans-serif",
                  }}
                  data-testid={`timer-mode-${m}`}
                >
                  {m === "regular" ? "Regular" : "Pomodoro"}
                </button>
              ))}
            </div>

            {/* Phase indicator for Pomodoro */}
            {isPomodoro && (
              <div className="mb-4 flex items-center justify-center gap-2">
                {phase === "work" ? <BookOpen size={14} className="text-[#FF3B30]" /> : <Coffee size={14} className="text-[#32D74B]" />}
                <span className="text-xs font-bold uppercase tracking-widest" style={{ color: timerColor }}>
                  {phase === "work" ? "Focus Time" : "Break Time"}
                </span>
              </div>
            )}

            {/* Clock */}
            <div
              className="font-mono text-6xl sm:text-8xl font-bold mb-2 transition-colors duration-300"
              style={{ color: timerColor, fontFamily: "'JetBrains Mono', monospace", letterSpacing: "0.05em" }}
              data-testid="timer-display"
            >
              {formatTime(displaySeconds)}
            </div>
            {mode === "regular" && (
              <p className="text-xs text-[#52525B] mb-6">{Math.floor(seconds / 60)} minutes elapsed</p>
            )}
            {isPomodoro && (
              <p className="text-xs text-[#52525B] mb-6">25 min work / 5 min break cycle</p>
            )}

            {/* Subject Selector */}
            <div className="relative max-w-xs mx-auto mb-6">
              <button
                onClick={() => setShowSubjectMenu(!showSubjectMenu)}
                className="w-full flex items-center justify-between px-4 py-2.5 rounded-md border text-sm font-medium transition-colors"
                style={{ background: "var(--bg-elevated)", borderColor: "rgba(255,255,255,0.1)", color: "var(--text-primary)" }}
                data-testid="subject-selector"
              >
                <span>{subject}</span>
                <ChevronDown size={14} className="text-[#52525B]" />
              </button>
              {showSubjectMenu && (
                <div
                  className="absolute top-full left-0 right-0 mt-1 rounded-md border z-20 overflow-hidden"
                  style={{ background: "var(--bg-elevated)", borderColor: "rgba(255,255,255,0.1)" }}
                >
                  {SUBJECTS.map(s => (
                    <button
                      key={s}
                      onClick={() => { setSubject(s); setShowSubjectMenu(false); }}
                      className="w-full px-4 py-2 text-sm text-left transition-colors hover:bg-white/5"
                      style={{ color: subject === s ? "#FFB000" : "var(--text-secondary)" }}
                      data-testid={`subject-option-${s}`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Controls */}
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={handleReset}
                className="p-3 rounded-md border transition-colors hover:bg-white/5"
                style={{ borderColor: "rgba(255,255,255,0.1)", color: "#A1A1AA" }}
                data-testid="timer-reset-btn"
              >
                <RotateCcw size={18} />
              </button>
              <button
                onClick={handleStart}
                className="px-8 py-3 rounded-md font-bold text-sm flex items-center gap-2 transition-all"
                style={{ background: timerColor, color: timerColor === "#32D74B" ? "#000" : running ? "#000" : "#000" }}
                data-testid="timer-start-stop-btn"
              >
                {running ? <Pause size={18} /> : <Play size={18} />}
                {running ? "Pause" : "Start"}
              </button>
              <button
                onClick={handleSave}
                disabled={saving || seconds < 60 && !isPomodoro}
                className="px-4 py-3 rounded-md border text-sm font-bold transition-colors"
                style={{
                  borderColor: "rgba(255,255,255,0.15)",
                  color: saving ? "#52525B" : "#A1A1AA",
                  background: "transparent",
                }}
                data-testid="timer-save-btn"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </motion.div>
        </div>

        {/* Sessions History */}
        <div>
          <div
            className="p-4 rounded-md border"
            style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }}
            data-testid="sessions-history"
          >
            <h3 className="font-['Outfit'] font-semibold text-white mb-4 flex items-center gap-2">
              <Timer size={15} className="text-[#007AFF]" /> Session History
            </h3>
            {sessions.length === 0 ? (
              <p className="text-sm text-[#52525B] text-center py-8">No sessions yet. Start studying!</p>
            ) : (
              <div className="space-y-2">
                {sessions.map(s => (
                  <div
                    key={s._id}
                    className="p-3 rounded-md border"
                    style={{ background: "var(--bg-elevated)", borderColor: "rgba(255,255,255,0.06)" }}
                    data-testid={`session-item-${s._id}`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium text-white truncate">{s.subject}</span>
                      <span
                        className="text-xs px-2 py-0.5 rounded-full"
                        style={{ background: s.session_type === "pomodoro" ? "rgba(255,59,48,0.15)" : "rgba(0,122,255,0.15)", color: s.session_type === "pomodoro" ? "#FF3B30" : "#007AFF" }}
                      >
                        {s.session_type}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#52525B]">
                      <span>{s.duration_minutes} min</span>
                      <span>{new Date(s.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
