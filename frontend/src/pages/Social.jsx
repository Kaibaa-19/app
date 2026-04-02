import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { Users, UserPlus, Search, Trophy, MessageCircle, Check, X, Flame, Crown, Clock, Send, ChevronLeft } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const ax = () => axios.create({ withCredentials: true });

const TABS = [
  { id: "friends", label: "Friends", icon: Users },
  { id: "find", label: "Find Friends", icon: UserPlus },
  { id: "leaderboard", label: "Leaderboard", icon: Trophy },
  { id: "messages", label: "Messages", icon: MessageCircle },
];

export default function Social() {
  const { user } = useAuth();
  const [tab, setTab] = useState("friends");
  const [friends, setFriends] = useState([]);
  const [requests, setRequests] = useState({ incoming: [], outgoing: [] });
  const [searchQ, setSearchQ] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [selectedFriend, setSelectedFriend] = useState(null);
  const [messages, setMessages] = useState([]);
  const [msgInput, setMsgInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const pollRef = useRef(null);

  const loadFriends = useCallback(async () => {
    try {
      const [f, r] = await Promise.all([
        ax().get(`${API}/social/friends`),
        ax().get(`${API}/social/friend-requests`),
      ]);
      setFriends(f.data);
      setRequests(r.data);
    } catch {}
  }, []);

  const loadLeaderboard = useCallback(async () => {
    try {
      const { data } = await ax().get(`${API}/social/leaderboard`);
      setLeaderboard(data);
    } catch {}
  }, []);

  useEffect(() => {
    loadFriends();
    loadLeaderboard();
  }, [loadFriends, loadLeaderboard]);

  useEffect(() => {
    if (messagesEndRef.current) messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (selectedFriend) {
      loadMessages(selectedFriend._id);
      pollRef.current = setInterval(() => loadMessages(selectedFriend._id), 5000);
    }
    return () => clearInterval(pollRef.current);
  }, [selectedFriend]);

  const loadMessages = async (friendId) => {
    try {
      const { data } = await ax().get(`${API}/social/chat/${friendId}`);
      setMessages(data);
    } catch {}
  };

  const handleSearch = async () => {
    if (searchQ.length < 2) return;
    try {
      const { data } = await ax().get(`${API}/social/search?q=${searchQ}`);
      setSearchResults(data);
    } catch { toast.error("Search failed"); }
  };

  const handleAddFriend = async (username) => {
    try {
      await ax().post(`${API}/social/friend-request`, { to_username: username });
      toast.success("Friend request sent!");
      handleSearch();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to send request");
    }
  };

  const handleAccept = async (requestId) => {
    try {
      await ax().put(`${API}/social/friend-request/${requestId}/accept`);
      toast.success("Friend added!");
      loadFriends();
    } catch { toast.error("Failed to accept"); }
  };

  const handleReject = async (requestId) => {
    try {
      await ax().put(`${API}/social/friend-request/${requestId}/reject`);
      loadFriends();
    } catch {}
  };

  const handleSendMsg = async () => {
    if (!msgInput.trim() || !selectedFriend) return;
    try {
      await ax().post(`${API}/social/chat/${selectedFriend._id}`, { content: msgInput.trim() });
      setMsgInput("");
      loadMessages(selectedFriend._id);
    } catch { toast.error("Failed to send message"); }
  };

  const inputStyle = { background: "var(--bg-elevated)", border: "1px solid rgba(255,255,255,0.1)", color: "var(--text-primary)", borderRadius: "6px", padding: "8px 12px", width: "100%", fontSize: "14px", fontFamily: "'IBM Plex Sans', sans-serif", outline: "none" };

  return (
    <div className="min-h-screen px-4 sm:px-6 py-8 max-w-6xl mx-auto" data-testid="social-page">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
        <p className="text-xs tracking-[0.2em] uppercase font-bold text-[#FFB000] mb-1">Social</p>
        <h1 className="font-['Outfit'] font-black text-2xl sm:text-3xl text-white">Study Community</h1>
      </motion.div>

      {/* Tabs */}
      <div className="flex gap-1 rounded-md border overflow-hidden mb-6 max-w-lg" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
        {TABS.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-bold transition-colors"
            style={{ background: tab === t.id ? "#FFB000" : "transparent", color: tab === t.id ? "#000" : "#A1A1AA", fontFamily: "'Outfit', sans-serif" }}
            data-testid={`social-tab-${t.id}`}
          >
            <t.icon size={13} />
            <span className="hidden sm:inline">{t.label}</span>
          </button>
        ))}
      </div>

      {/* Friends Tab */}
      {tab === "friends" && (
        <div data-testid="friends-tab">
          {/* Incoming requests badge */}
          {requests.incoming.length > 0 && (
            <div className="mb-4 p-3 rounded-md border" style={{ background: "rgba(255,176,0,0.08)", borderColor: "rgba(255,176,0,0.3)" }}>
              <p className="text-sm font-semibold text-[#FFB000] mb-2">
                {requests.incoming.length} pending friend request{requests.incoming.length > 1 ? "s" : ""}
              </p>
              <div className="space-y-2">
                {requests.incoming.map(req => (
                  <div key={req._id} className="flex items-center justify-between" data-testid={`incoming-request-${req._id}`}>
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-md flex items-center justify-center text-xs font-black" style={{ background: "rgba(255,176,0,0.2)", color: "#FFB000" }}>
                        {req.from_user?.username?.slice(0, 2).toUpperCase() || "??"}
                      </div>
                      <span className="text-sm text-white">{req.from_user?.username}</span>
                      <span className="text-xs text-[#52525B]">Lv.{req.from_user?.level}</span>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => handleAccept(req._id)} className="p-1.5 rounded-md bg-green-500/20 text-green-400 hover:bg-green-500/30 transition-colors" data-testid={`accept-request-${req._id}`}><Check size={13} /></button>
                      <button onClick={() => handleReject(req._id)} className="p-1.5 rounded-md bg-red-500/20 text-[#FF3B30] hover:bg-red-500/30 transition-colors" data-testid={`reject-request-${req._id}`}><X size={13} /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {friends.length === 0 ? (
            <div className="text-center py-16">
              <Users size={40} className="text-[#52525B] mx-auto mb-3" />
              <p className="text-sm text-[#52525B]">No friends yet. Find classmates in the "Find Friends" tab!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {friends.map(f => (
                <div key={f._id} className="card-hover p-4 rounded-md border" style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }} data-testid={`friend-card-${f._id}`}>
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-md flex items-center justify-center text-sm font-black" style={{ background: "rgba(255,176,0,0.15)", color: "#FFB000", fontFamily: "'Outfit', sans-serif" }}>
                      {f.username?.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">{f.username}</p>
                      <p className="text-xs text-[#52525B]">Level {f.level} · {f.rank_tier || "Starter"}</p>
                    </div>
                  </div>
                  <div className="flex gap-3 text-xs mb-3">
                    <div className="flex items-center gap-1"><Clock size={11} className="text-[#007AFF]" /><span className="text-[#A1A1AA]">{f.total_study_hours}h</span></div>
                    <div className="flex items-center gap-1"><Flame size={11} className="text-[#FF3B30]" /><span className="text-[#A1A1AA]">{f.streak}d</span></div>
                    <div className="flex items-center gap-1"><Crown size={11} className="text-[#FFB000]" /><span className="text-[#A1A1AA]">Lv.{f.level}</span></div>
                  </div>
                  <button
                    onClick={() => { setSelectedFriend(f); setTab("messages"); }}
                    className="w-full flex items-center justify-center gap-2 py-1.5 rounded-md border text-xs font-semibold transition-colors hover:bg-white/5"
                    style={{ borderColor: "rgba(255,255,255,0.1)", color: "#A1A1AA" }}
                    data-testid={`message-friend-${f._id}`}
                  >
                    <MessageCircle size={12} /> Message
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Find Friends Tab */}
      {tab === "find" && (
        <div data-testid="find-friends-tab">
          <div className="max-w-md mb-6">
            <div className="flex gap-2">
              <input
                type="text"
                value={searchQ}
                onChange={e => setSearchQ(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleSearch()}
                placeholder="Search by username..."
                style={{ ...inputStyle, flex: 1 }}
                data-testid="friend-search-input"
              />
              <button onClick={handleSearch} className="btn-amber px-4 py-2 rounded-md text-sm font-bold" data-testid="friend-search-btn">
                <Search size={15} />
              </button>
            </div>
          </div>

          {searchResults.length > 0 && (
            <div className="space-y-2 mb-6" data-testid="search-results">
              {searchResults.map(u => (
                <div key={u._id} className="flex items-center justify-between p-3 rounded-md border" style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }} data-testid={`search-result-${u._id}`}>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-md flex items-center justify-center text-xs font-black" style={{ background: "rgba(255,176,0,0.15)", color: "#FFB000" }}>
                      {u.username?.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">{u.username}</p>
                      <p className="text-xs text-[#52525B]">Level {u.level} · {u.streak}d streak</p>
                    </div>
                  </div>
                  {u.friend_status === "none" ? (
                    <button onClick={() => handleAddFriend(u.username)} className="btn-amber px-3 py-1.5 rounded-md text-xs font-bold" data-testid={`add-friend-${u._id}`}>
                      <UserPlus size={12} className="inline mr-1" /> Add
                    </button>
                  ) : (
                    <span className="text-xs px-3 py-1.5 rounded-md font-medium" style={{ background: "rgba(50,215,75,0.1)", color: "#32D74B", border: "1px solid rgba(50,215,75,0.2)" }}>
                      {u.friend_status === "accepted" ? "Friends" : "Pending"}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Outgoing requests */}
          {requests.outgoing.length > 0 && (
            <div>
              <h3 className="font-['Outfit'] font-semibold text-white mb-3 text-sm">Outgoing Requests</h3>
              <div className="space-y-2">
                {requests.outgoing.map(req => (
                  <div key={req._id} className="flex items-center gap-3 p-3 rounded-md border" style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.06)" }}>
                    <div className="w-7 h-7 rounded-md flex items-center justify-center text-xs font-black" style={{ background: "rgba(255,176,0,0.15)", color: "#FFB000" }}>
                      {req.to_user?.username?.slice(0, 2).toUpperCase() || "??"}
                    </div>
                    <span className="text-sm text-[#A1A1AA] flex-1">{req.to_user?.username}</span>
                    <span className="text-xs text-[#52525B]">Pending</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Leaderboard Tab */}
      {tab === "leaderboard" && (
        <div data-testid="leaderboard-tab">
          <div className="mb-4">
            <p className="text-xs text-[#52525B]">Weekly XP leaderboard — resets every Monday</p>
          </div>
          <div className="rounded-md border overflow-hidden" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
            {leaderboard.length === 0 ? (
              <div className="text-center py-12 text-sm text-[#52525B]">Add friends to see the leaderboard!</div>
            ) : (
              leaderboard.map((u, i) => (
                <div
                  key={u.username}
                  className="flex items-center gap-3 p-4 border-b"
                  style={{ background: u.is_me ? "rgba(255,176,0,0.06)" : i % 2 === 0 ? "var(--bg-surface)" : "transparent", borderColor: "rgba(255,255,255,0.05)" }}
                  data-testid={`leaderboard-row-${u.rank}`}
                >
                  <div className="w-8 h-8 rounded-md flex items-center justify-center text-xs font-black" style={{ background: i === 0 ? "rgba(255,215,0,0.2)" : i === 1 ? "rgba(192,192,192,0.2)" : i === 2 ? "rgba(205,127,50,0.15)" : "rgba(255,255,255,0.04)", color: i === 0 ? "#FFD700" : i === 1 ? "#C0C0C0" : i === 2 ? "#CD7F32" : "#52525B", fontFamily: "'Outfit', sans-serif" }}>
                    {u.rank}
                  </div>
                  <div className="w-8 h-8 rounded-md flex items-center justify-center text-xs font-black" style={{ background: "rgba(255,176,0,0.15)", color: "#FFB000", fontFamily: "'Outfit', sans-serif" }}>
                    {u.username?.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-white truncate">{u.username}</span>
                      {u.is_me && <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: "rgba(255,176,0,0.15)", color: "#FFB000" }}>You</span>}
                    </div>
                    <div className="text-xs text-[#52525B]">{u.rank_tier} · Lv.{u.level}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold text-[#FFB000]">{u.weekly_xp} XP</div>
                    <div className="text-xs text-[#52525B]">{u.weekly_study_hours}h this week</div>
                  </div>
                  <div className="flex items-center gap-1 ml-2">
                    <Flame size={12} className="text-[#FF3B30]" />
                    <span className="text-xs text-[#A1A1AA]">{u.streak}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Messages Tab */}
      {tab === "messages" && (
        <div className="flex gap-4 h-[60vh]" data-testid="messages-tab">
          {/* Friends list */}
          <div className={`${selectedFriend ? "hidden md:flex" : "flex"} flex-col w-full md:w-64 border rounded-md overflow-hidden`} style={{ borderColor: "rgba(255,255,255,0.08)", background: "var(--bg-surface)" }}>
            <div className="p-3 border-b" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
              <p className="text-xs font-bold text-[#A1A1AA] uppercase tracking-wider">Friends</p>
            </div>
            {friends.length === 0 ? (
              <p className="text-xs text-[#52525B] text-center p-4">No friends yet</p>
            ) : (
              friends.map(f => (
                <button
                  key={f._id}
                  onClick={() => setSelectedFriend(f)}
                  className="flex items-center gap-3 p-3 text-left transition-colors hover:bg-white/5 border-b"
                  style={{ borderColor: "rgba(255,255,255,0.04)", background: selectedFriend?._id === f._id ? "rgba(255,176,0,0.08)" : "transparent" }}
                  data-testid={`dm-friend-${f._id}`}
                >
                  <div className="w-8 h-8 rounded-md flex items-center justify-center text-xs font-black shrink-0" style={{ background: "rgba(255,176,0,0.15)", color: "#FFB000" }}>
                    {f.username?.slice(0, 2).toUpperCase()}
                  </div>
                  <span className="text-sm text-white truncate">{f.username}</span>
                </button>
              ))
            )}
          </div>

          {/* Chat */}
          {selectedFriend ? (
            <div className="flex-1 flex flex-col border rounded-md overflow-hidden" style={{ borderColor: "rgba(255,255,255,0.08)", background: "var(--bg-surface)" }}>
              <div className="p-3 border-b flex items-center gap-2" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
                <button onClick={() => setSelectedFriend(null)} className="md:hidden text-[#A1A1AA] mr-1"><ChevronLeft size={16} /></button>
                <div className="w-7 h-7 rounded-md flex items-center justify-center text-xs font-black" style={{ background: "rgba(255,176,0,0.15)", color: "#FFB000" }}>{selectedFriend.username?.slice(0,2).toUpperCase()}</div>
                <span className="text-sm font-semibold text-white">{selectedFriend.username}</span>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-3" data-testid="dm-messages">
                {messages.length === 0 ? <p className="text-xs text-[#52525B] text-center py-8">No messages yet. Say hi!</p> : (
                  messages.map((msg, i) => (
                    <div key={msg._id || i} className={`flex ${msg.from_user_id === user?._id ? "justify-end" : "justify-start"}`}>
                      <div className="max-w-[70%] px-3 py-2 rounded-md text-sm" style={{ background: msg.from_user_id === user?._id ? "#FFB000" : "var(--bg-elevated)", color: msg.from_user_id === user?._id ? "#000" : "var(--text-primary)", borderRadius: msg.from_user_id === user?._id ? "10px 10px 2px 10px" : "2px 10px 10px 10px" }}>
                        {msg.content}
                      </div>
                    </div>
                  ))
                )}
                <div ref={messagesEndRef} />
              </div>
              <div className="p-3 border-t flex gap-2" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
                <input
                  type="text"
                  value={msgInput}
                  onChange={e => setMsgInput(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleSendMsg()}
                  placeholder="Type a message..."
                  className="flex-1 px-3 py-2 rounded-md text-sm"
                  style={{ background: "var(--bg-elevated)", border: "1px solid rgba(255,255,255,0.1)", color: "var(--text-primary)", outline: "none" }}
                  data-testid="dm-input"
                />
                <button onClick={handleSendMsg} disabled={!msgInput.trim()} className="btn-amber p-2 rounded-md" data-testid="dm-send-btn"><Send size={14} /></button>
              </div>
            </div>
          ) : (
            <div className="hidden md:flex flex-1 items-center justify-center border rounded-md" style={{ borderColor: "rgba(255,255,255,0.06)", color: "#52525B" }}>
              <p className="text-sm">Select a friend to start messaging</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
