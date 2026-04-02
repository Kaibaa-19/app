import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import { toast } from "sonner";
import { Crown, Sparkles, CalendarDays, BookOpen, TrendingUp, Flame, Zap, Plus, Trash2, Send, MessageSquare, ChevronRight, Bot } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const ax = () => axios.create({ withCredentials: true });

const AGENTS = [
  { id: "crownai", name: "CrownAI", desc: "Command center — study plans, insights", icon: Crown, color: "#FFB000" },
  { id: "astra", name: "Astra", desc: "Explains concepts, solves doubts, generates notes", icon: Sparkles, color: "#007AFF" },
  { id: "schedra", name: "Schedra", desc: "Creates optimized study schedules", icon: CalendarDays, color: "#32D74B" },
  { id: "qubit", name: "Qubit", desc: "Generates MCQs, short & long answer tests", icon: BookOpen, color: "#FF9F0A" },
  { id: "insighta", name: "Insighta", desc: "Identifies weak spots and improvements", icon: TrendingUp, color: "#5AC8FA" },
  { id: "ignis", name: "Ignis", desc: "Motivation and streak coaching", icon: Flame, color: "#FF3B30" },
  { id: "xpulse", name: "XPulse", desc: "XP, levels, missions, gamification guide", icon: Zap, color: "#FFD60A" },
];

function renderMessage(text) {
  if (!text) return null;
  const parts = text.split("\n");
  return parts.map((line, i) => {
    if (!line.trim()) return <br key={i} />;
    const formatted = line
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/`(.+?)`/g, "<code style='background:rgba(255,255,255,0.1);padding:1px 4px;border-radius:3px;font-family:monospace;font-size:12px'>$1</code>");
    return <p key={i} className="mb-1" dangerouslySetInnerHTML={{ __html: formatted }} />;
  });
}

export default function AIHub() {
  const [selectedAgent, setSelectedAgent] = useState("crownai");
  const [sessions, setSessions] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const loadSessions = useCallback(async (agentId) => {
    try {
      const { data } = await ax().get(`${API}/ai/sessions?agent=${agentId}`);
      setSessions(data);
    } catch {}
  }, []);

  useEffect(() => {
    loadSessions(selectedAgent);
    setActiveSession(null);
    setMessages([]);
  }, [selectedAgent, loadSessions]);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, sending]);

  const loadMessages = async (sessionId) => {
    setLoadingMsgs(true);
    try {
      const { data } = await ax().get(`${API}/ai/sessions/${sessionId}/messages`);
      setMessages(data);
    } catch {} finally {
      setLoadingMsgs(false);
    }
  };

  const handleSelectSession = async (session) => {
    setActiveSession(session);
    setShowSidebar(false);
    await loadMessages(session._id);
    setTimeout(() => inputRef.current?.focus(), 100);
  };

  const handleNewChat = async () => {
    try {
      const { data } = await ax().post(`${API}/ai/sessions`, { ai_agent: selectedAgent });
      setSessions(prev => [data, ...prev]);
      setActiveSession(data);
      setMessages([]);
      setShowSidebar(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    } catch {
      toast.error("Failed to create chat");
    }
  };

  const handleDelete = async (e, sessionId) => {
    e.stopPropagation();
    try {
      await ax().delete(`${API}/ai/sessions/${sessionId}`);
      setSessions(prev => prev.filter(s => s._id !== sessionId));
      if (activeSession?._id === sessionId) {
        setActiveSession(null);
        setMessages([]);
      }
    } catch {
      toast.error("Failed to delete");
    }
  };

  const handleSend = async () => {
    if (!input.trim() || sending) return;
    if (!activeSession) {
      toast.error("Please select or start a chat first");
      return;
    }
    const userMsg = { role: "user", content: input.trim(), created_at: new Date().toISOString(), _id: "temp-" + Date.now() };
    setMessages(prev => [...prev, userMsg]);
    const sentInput = input.trim();
    setInput("");
    setSending(true);
    try {
      const { data } = await ax().post(`${API}/ai/sessions/${activeSession._id}/messages`, { content: sentInput });
      setMessages(prev => [...prev.filter(m => m._id !== userMsg._id), { role: "user", content: sentInput, created_at: userMsg.created_at, _id: userMsg._id }, data.ai_message]);
    } catch {
      toast.error("Failed to get AI response");
      setMessages(prev => prev.filter(m => m._id !== userMsg._id));
    } finally {
      setSending(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  const currentAgent = AGENTS.find(a => a.id === selectedAgent);

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--bg-page)" }} data-testid="ai-hub-page">
      {/* Header */}
      <div className="px-4 sm:px-6 py-6 border-b" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
        <p className="text-xs tracking-[0.2em] uppercase font-bold text-[#FFB000] mb-1">AI Hub</p>
        <h1 className="font-['Outfit'] font-black text-2xl sm:text-3xl text-white">Your AI Ecosystem</h1>
      </div>

      {/* Agent Selector */}
      <div className="px-4 sm:px-6 py-4 border-b overflow-x-auto" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
        <div className="flex gap-2 min-w-max">
          {AGENTS.map(agent => {
            const active = selectedAgent === agent.id;
            return (
              <button
                key={agent.id}
                onClick={() => setSelectedAgent(agent.id)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-md border transition-all shrink-0"
                style={{
                  background: active ? `${agent.color}15` : "var(--bg-surface)",
                  borderColor: active ? `${agent.color}50` : "rgba(255,255,255,0.08)",
                  color: active ? agent.color : "#A1A1AA",
                }}
                data-testid={`agent-btn-${agent.id}`}
              >
                <agent.icon size={15} style={{ color: active ? agent.color : "#52525B" }} />
                <span className="text-sm font-semibold font-['Outfit']">{agent.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Layout */}
      <div className="flex flex-1 overflow-hidden" style={{ height: "calc(100vh - 220px)" }}>
        {/* Sidebar: Sessions */}
        <div
          className={`${showSidebar ? "flex" : "hidden md:flex"} flex-col border-r`}
          style={{ width: 260, minWidth: 260, borderColor: "rgba(255,255,255,0.08)", background: "var(--bg-surface)" }}
          data-testid="ai-sessions-sidebar"
        >
          <div className="p-3 border-b" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
            <div className="flex items-center gap-2 mb-2 px-1">
              {currentAgent && <currentAgent.icon size={14} style={{ color: currentAgent.color }} />}
              <span className="text-xs font-bold text-white font-['Outfit']">{currentAgent?.name}</span>
            </div>
            <button
              onClick={handleNewChat}
              className="btn-amber w-full flex items-center justify-center gap-2 py-2 rounded-md text-xs font-bold"
              data-testid="new-chat-btn"
            >
              <Plus size={13} /> New Chat
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-2">
            {sessions.length === 0 ? (
              <p className="text-xs text-[#52525B] text-center py-6 px-2">No chats yet. Start a new conversation!</p>
            ) : (
              sessions.map(s => (
                <div
                  key={s._id}
                  onClick={() => handleSelectSession(s)}
                  className="group flex items-center gap-2 p-2.5 rounded-md cursor-pointer mb-1 transition-colors"
                  style={{ background: activeSession?._id === s._id ? "rgba(255,176,0,0.1)" : "transparent" }}
                  data-testid={`session-item-${s._id}`}
                >
                  <MessageSquare size={13} className="text-[#52525B] shrink-0" />
                  <span className="text-xs text-[#A1A1AA] flex-1 truncate">{s.title}</span>
                  <button
                    onClick={e => handleDelete(e, s._id)}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded hover:text-[#FF3B30] text-[#52525B] transition-all"
                    data-testid={`delete-session-${s._id}`}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Chat Area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {!activeSession ? (
            <div className="flex-1 flex items-center justify-center flex-col gap-4 px-4">
              <div className="w-16 h-16 rounded-md flex items-center justify-center" style={{ background: `${currentAgent?.color}15`, border: `1px solid ${currentAgent?.color}30` }}>
                {currentAgent && <currentAgent.icon size={28} style={{ color: currentAgent.color }} />}
              </div>
              <div className="text-center">
                <h2 className="font-['Outfit'] font-bold text-xl text-white mb-1">{currentAgent?.name}</h2>
                <p className="text-sm text-[#52525B] max-w-xs">{currentAgent?.desc}</p>
              </div>
              <button onClick={handleNewChat} className="btn-amber flex items-center gap-2 px-6 py-2.5 rounded-md text-sm font-bold" data-testid="start-chat-hero-btn">
                <Plus size={15} /> Start Chatting
              </button>
              <button onClick={() => setShowSidebar(true)} className="md:hidden text-xs text-[#FFB000] underline">
                View sessions
              </button>
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <div className="px-4 py-3 border-b flex items-center gap-3" style={{ borderColor: "rgba(255,255,255,0.08)", background: "var(--bg-surface)" }}>
                <button onClick={() => setShowSidebar(true)} className="md:hidden text-[#A1A1AA]">
                  <ChevronRight size={18} className="rotate-180" />
                </button>
                {currentAgent && <currentAgent.icon size={16} style={{ color: currentAgent.color }} />}
                <span className="text-sm font-semibold text-white truncate">{activeSession.title}</span>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4" data-testid="chat-messages">
                {loadingMsgs ? (
                  <div className="flex justify-center py-8"><Bot size={24} className="text-[#52525B] animate-pulse" /></div>
                ) : messages.length === 0 ? (
                  <div className="text-center py-12">
                    <p className="text-sm text-[#52525B]">Send a message to get started!</p>
                  </div>
                ) : (
                  messages.map((msg, i) => (
                    <motion.div
                      key={msg._id || i}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                      data-testid={`message-${msg.role}-${i}`}
                    >
                      {msg.role === "assistant" && (
                        <div className="w-7 h-7 rounded-md flex items-center justify-center mr-2 shrink-0 mt-0.5" style={{ background: `${currentAgent?.color}20` }}>
                          {currentAgent && <currentAgent.icon size={13} style={{ color: currentAgent.color }} />}
                        </div>
                      )}
                      <div
                        className="max-w-[75%] px-4 py-3 rounded-md text-sm leading-relaxed"
                        style={{
                          background: msg.role === "user" ? "#FFB000" : "var(--bg-elevated)",
                          color: msg.role === "user" ? "#000" : "var(--text-primary)",
                          borderRadius: msg.role === "user" ? "12px 12px 2px 12px" : "2px 12px 12px 12px",
                          border: msg.role === "assistant" ? "1px solid rgba(255,255,255,0.06)" : "none",
                        }}
                      >
                        {msg.role === "user" ? msg.content : renderMessage(msg.content)}
                      </div>
                    </motion.div>
                  ))
                )}
                {sending && (
                  <div className="flex justify-start">
                    <div className="w-7 h-7 rounded-md flex items-center justify-center mr-2 shrink-0" style={{ background: `${currentAgent?.color}20` }}>
                      {currentAgent && <currentAgent.icon size={13} style={{ color: currentAgent.color }} />}
                    </div>
                    <div className="px-4 py-3 rounded-md text-sm" style={{ background: "var(--bg-elevated)", border: "1px solid rgba(255,255,255,0.06)" }}>
                      <span className="ticker text-[#52525B]">Thinking...</span>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Input */}
              <div className="p-4 border-t" style={{ borderColor: "rgba(255,255,255,0.08)", background: "var(--bg-surface)" }}>
                <div className="flex gap-2">
                  <input
                    ref={inputRef}
                    type="text"
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && !e.shiftKey && handleSend()}
                    placeholder={`Ask ${currentAgent?.name} anything...`}
                    className="flex-1 px-4 py-2.5 rounded-md text-sm"
                    style={{ background: "var(--bg-elevated)", border: "1px solid rgba(255,255,255,0.1)", color: "var(--text-primary)", outline: "none", fontFamily: "'IBM Plex Sans', sans-serif" }}
                    disabled={sending}
                    data-testid="chat-input"
                  />
                  <button
                    onClick={handleSend}
                    disabled={!input.trim() || sending}
                    className="btn-amber px-4 py-2.5 rounded-md flex items-center justify-center"
                    data-testid="chat-send-btn"
                  >
                    <Send size={15} />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
