import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Crown, LayoutDashboard, Calendar, Timer, Trophy, User, LogOut, Menu, X, Sun, Moon, Sparkles, Users, BarChart2 } from "lucide-react";

const navLinks = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/planner", label: "Planner", icon: Calendar },
  { to: "/timer", label: "Timer", icon: Timer },
  { to: "/ai-hub", label: "AI Hub", icon: Sparkles },
  { to: "/social", label: "Social", icon: Users },
  { to: "/analytics", label: "Analytics", icon: BarChart2 },
  { to: "/gamification", label: "Progress", icon: Trophy },
  { to: "/profile", label: "Profile", icon: User },
];

export default function Navbar({ theme, toggleTheme }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  if (!user) return null;

  return (
    <>
      <nav
        className="fixed top-0 left-0 right-0 z-50 border-b"
        style={{
          background: "rgba(10,10,10,0.8)",
          backdropFilter: "blur(20px)",
          borderColor: "rgba(255,255,255,0.08)",
        }}
        data-testid="main-navbar"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          {/* Logo */}
          <Link to="/dashboard" className="flex items-center gap-2 group" data-testid="navbar-logo">
            <Crown size={22} className="text-[#FFB000] group-hover:scale-110 transition-transform duration-150" />
            <span className="font-['Outfit'] font-black text-lg text-white tracking-tight">CrownQuest</span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-0.5">
            {navLinks.map(({ to, label, icon: Icon }) => {
              const active = location.pathname === to;
              return (
                <Link
                  key={to}
                  to={to}
                  data-testid={`nav-${label.toLowerCase().replace(" ", "-")}`}
                  title={label}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors duration-150"
                  style={{
                    color: active ? "#FFB000" : "#A1A1AA",
                    background: active ? "rgba(255,176,0,0.1)" : "transparent",
                  }}
                >
                  <Icon size={14} />
                  <span className="hidden lg:inline">{label}</span>
                </Link>
              );
            })}
          </div>

          {/* Right side */}
          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-md text-[#A1A1AA] hover:text-white transition-colors"
              data-testid="theme-toggle"
              title="Toggle theme"
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <div className="hidden md:flex items-center gap-2 pl-2 border-l" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
              <div className="flex items-center gap-2 px-2 py-1 rounded-md" style={{ background: "rgba(255,176,0,0.08)" }}>
                <Crown size={14} className="text-[#FFB000]" />
                <span className="text-xs font-['Outfit'] font-bold text-[#FFB000]">Lv.{user.level || 1}</span>
              </div>
              <span className="text-sm text-[#A1A1AA] font-medium truncate max-w-[100px]">{user.username}</span>
              <button
                onClick={handleLogout}
                className="p-1.5 rounded-md text-[#A1A1AA] hover:text-[#FF3B30] transition-colors"
                data-testid="logout-button"
                title="Logout"
              >
                <LogOut size={16} />
              </button>
            </div>
            {/* Mobile menu toggle */}
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="md:hidden p-2 rounded-md text-[#A1A1AA] hover:text-white"
              data-testid="mobile-menu-toggle"
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div
            className="md:hidden border-t py-2"
            style={{ background: "rgba(10,10,10,0.95)", borderColor: "rgba(255,255,255,0.08)" }}
          >
            {navLinks.map(({ to, label, icon: Icon }) => {
              const active = location.pathname === to;
              return (
                <Link
                  key={to}
                  to={to}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-3 px-4 py-3 text-sm font-medium transition-colors"
                  style={{ color: active ? "#FFB000" : "#A1A1AA" }}
                >
                  <Icon size={18} />
                  {label}
                </Link>
              );
            })}
            <div className="px-4 py-3 border-t flex items-center justify-between" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
              <span className="text-sm text-[#A1A1AA]">{user.username} · Lv.{user.level}</span>
              <button onClick={handleLogout} className="flex items-center gap-2 text-sm text-[#FF3B30]">
                <LogOut size={15} /> Logout
              </button>
            </div>
          </div>
        )}
      </nav>
      <div className="h-14" />
    </>
  );
}
