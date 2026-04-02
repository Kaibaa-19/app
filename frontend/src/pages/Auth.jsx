import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth, formatError } from "@/context/AuthContext";
import { Crown, Eye, EyeOff, Mail, Lock, User, ArrowRight } from "lucide-react";
import { toast } from "sonner";

export default function Auth({ mode }) {
  const [activeMode, setActiveMode] = useState(mode || "login");
  const [form, setForm] = useState({ email: "", password: "", username: "" });
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const handleChange = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async e => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (activeMode === "login") {
        await login(form.email, form.password);
        toast.success("Welcome back!");
      } else {
        if (!form.username.trim()) { setError("Username is required"); setLoading(false); return; }
        await register(form.email, form.password, form.username);
        toast.success("Account created! Welcome to CrownQuest!");
      }
      navigate("/dashboard");
    } catch (err) {
      setError(formatError(err.response?.data?.detail) || err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async e => {
    e.preventDefault();
    setLoading(true);
    try {
      const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
      const axios = (await import("axios")).default;
      await axios.post(`${API}/auth/forgot-password`, { email: forgotEmail });
      toast.success("Reset link sent! Check your email.");
      setForgotMode(false);
    } catch (err) {
      toast.error("Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = {
    background: "var(--bg-elevated)",
    border: "1px solid rgba(255,255,255,0.1)",
    color: "var(--text-primary)",
    borderRadius: "6px",
    padding: "10px 12px 10px 36px",
    width: "100%",
    fontSize: "14px",
    fontFamily: "'IBM Plex Sans', sans-serif",
    outline: "none",
    transition: "border-color 0.15s",
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4 py-12"
      style={{ background: "var(--bg-page)" }}
    >
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-sm"
      >
        {/* Logo */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2 mb-4">
            <Crown size={28} className="text-[#FFB000]" />
            <span className="font-['Outfit'] font-black text-2xl text-white">CrownQuest</span>
          </Link>
          <p className="text-sm text-[#A1A1AA]">
            {forgotMode ? "Reset your password" : activeMode === "login" ? "Welcome back, Scholar" : "Begin your quest"}
          </p>
        </div>

        {/* Card */}
        <div
          className="rounded-md border p-6"
          style={{ background: "var(--bg-surface)", borderColor: "rgba(255,255,255,0.08)" }}
          data-testid="auth-card"
        >
          {forgotMode ? (
            <form onSubmit={handleForgot} className="space-y-4">
              <div className="relative">
                <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#52525B]" />
                <input
                  type="email"
                  placeholder="Your email"
                  value={forgotEmail}
                  onChange={e => setForgotEmail(e.target.value)}
                  style={inputStyle}
                  required
                  data-testid="forgot-email-input"
                />
              </div>
              <button type="submit" disabled={loading} className="btn-amber w-full py-2.5 rounded-md text-sm font-bold flex items-center justify-center gap-2" data-testid="forgot-submit-btn">
                {loading ? "Sending..." : "Send Reset Link"}
              </button>
              <button type="button" onClick={() => setForgotMode(false)} className="w-full text-sm text-[#A1A1AA] hover:text-white transition-colors text-center">
                Back to sign in
              </button>
            </form>
          ) : (
            <>
              {/* Mode Toggle */}
              <div
                className="flex rounded-md border mb-6 overflow-hidden"
                style={{ borderColor: "rgba(255,255,255,0.08)" }}
                data-testid="auth-mode-toggle"
              >
                {["login", "register"].map(m => (
                  <button
                    key={m}
                    onClick={() => { setActiveMode(m); setError(""); }}
                    className="flex-1 py-2 text-sm font-semibold transition-colors"
                    style={{
                      background: activeMode === m ? "#FFB000" : "transparent",
                      color: activeMode === m ? "#000" : "#A1A1AA",
                      fontFamily: "'Outfit', sans-serif",
                    }}
                    data-testid={`auth-tab-${m}`}
                  >
                    {m === "login" ? "Sign In" : "Sign Up"}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {activeMode === "register" && (
                  <div className="relative">
                    <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#52525B]" />
                    <input
                      type="text"
                      name="username"
                      placeholder="Username"
                      value={form.username}
                      onChange={handleChange}
                      style={inputStyle}
                      required
                      minLength={3}
                      data-testid="register-username-input"
                    />
                  </div>
                )}
                <div className="relative">
                  <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#52525B]" />
                  <input
                    type="email"
                    name="email"
                    placeholder="Email address"
                    value={form.email}
                    onChange={handleChange}
                    style={inputStyle}
                    required
                    data-testid="auth-email-input"
                  />
                </div>
                <div className="relative">
                  <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#52525B]" />
                  <input
                    type={showPw ? "text" : "password"}
                    name="password"
                    placeholder="Password"
                    value={form.password}
                    onChange={handleChange}
                    style={{ ...inputStyle, paddingRight: "36px" }}
                    required
                    minLength={6}
                    data-testid="auth-password-input"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw(!showPw)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#52525B] hover:text-[#A1A1AA]"
                    data-testid="toggle-password-visibility"
                  >
                    {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>

                {error && (
                  <p className="text-xs text-[#FF3B30] px-1" data-testid="auth-error">{error}</p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-amber w-full py-2.5 rounded-md text-sm font-bold flex items-center justify-center gap-2"
                  data-testid="auth-submit-btn"
                >
                  {loading ? "Please wait..." : activeMode === "login" ? "Sign In" : "Create Account"}
                  {!loading && <ArrowRight size={16} />}
                </button>

                {activeMode === "login" && (
                  <button
                    type="button"
                    onClick={() => setForgotMode(true)}
                    className="w-full text-xs text-[#52525B] hover:text-[#A1A1AA] transition-colors text-center"
                    data-testid="forgot-password-link"
                  >
                    Forgot password?
                  </button>
                )}
              </form>
            </>
          )}
        </div>

        <p className="text-center text-xs text-[#52525B] mt-4">
          {activeMode === "login" ? (
            <>Don't have an account?{" "}
              <button onClick={() => { setActiveMode("register"); setError(""); }} className="text-[#FFB000] hover:underline">Sign up free</button>
            </>
          ) : (
            <>Already have an account?{" "}
              <button onClick={() => { setActiveMode("login"); setError(""); }} className="text-[#FFB000] hover:underline">Sign in</button>
            </>
          )}
        </p>
      </motion.div>
    </div>
  );
}
