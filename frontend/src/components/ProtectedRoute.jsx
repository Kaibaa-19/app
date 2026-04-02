import { Navigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Crown } from "lucide-react";

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--bg-page)" }}>
        <div className="flex flex-col items-center gap-4">
          <Crown size={40} className="text-[#FFB000] pulse-glow" />
          <p className="text-[#A1A1AA] font-['IBM_Plex_Sans']">Loading CrownQuest...</p>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  return children;
}
