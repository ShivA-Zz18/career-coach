import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Compass, Briefcase, Menu, X, RotateCcw, Sparkles, Lock, Map } from "lucide-react";
import { useCandidate } from "../context/CandidateContext.jsx";
import { useProgressionStore } from "../hooks/useProgressionStore.js";

const spring = { type: "spring", stiffness: 260, damping: 20 };

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { candidate, resetSession } = useCandidate();
  const { roadmapUnlocked, lockReason } = useProgressionStore();

  const isJobsRoute = location.pathname.startsWith("/jobs");
  const isRoadmapRoute =
    location.pathname.startsWith("/dashboard") || location.pathname.startsWith("/roadmap");
  const activeKey = isJobsRoute ? "jobs" : isRoadmapRoute ? "roadmap" : "coach";

  const navItems = [
    { key: "coach", label: "Career Coach", icon: Compass, path: "/", locked: false },
    {
      key: "roadmap",
      label: "Roadmap",
      icon: roadmapUnlocked ? Map : Lock,
      path: "/roadmap",
      locked: !roadmapUnlocked,
      tooltip: roadmapUnlocked
        ? "Unlocked — view your 4-week plan & courses"
        : lockReason || "Locked — pass the skill quiz (60%+) to unlock",
    },
    { key: "jobs", label: "Job & Internship Portal", icon: Briefcase, path: "/jobs", locked: false },
  ];

  const handleNavClick = (item) => {
    if (item.locked) return;
    setMobileMenuOpen(false);
    navigate(item.path);
  };

  return (
    <motion.nav
      initial={{ opacity: 0, y: -30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...spring, delay: 0.05 }}
      className="sticky top-0 z-50 glass-ultra border-b border-border/20 w-full grain-card"
      style={{
        boxShadow:
          "inset 0 1px 0 rgba(255,255,255,0.07), 0 8px 40px -8px rgba(0,0,0,0.6), 0 1px 0 rgba(255,255,255,0.04), 0 0 80px -20px rgba(0,210,255,0.08)",
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-16">
        {/* Brand Logo */}
        <div
          className="flex items-center gap-3 cursor-pointer select-none"
          onClick={() => {
            setMobileMenuOpen(false);
            navigate("/");
          }}
        >
          <motion.div
            whileHover={{ rotate: 15, scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            className="w-10 h-10 rounded-xl overflow-hidden relative border border-cyan-400/30 animate-breathe flex items-center justify-center bg-gradient-to-br from-cyan-500/20 via-purple-500/20 to-pink-500/20"
            style={{ boxShadow: "0 0 20px rgba(0,210,255,0.3), 0 0 40px rgba(0,210,255,0.1)" }}
          >
            <Sparkles size={18} className="text-neon-cyan" />
          </motion.div>
          <div className="hidden sm:flex flex-col ml-1">
            <span className="font-black font-display text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-purple-400 to-pink-400 text-[20px] tracking-[0.08em] drop-shadow-[0_0_12px_rgba(34,211,238,0.6)] leading-none mb-1">
              CAREERBRIDGE
            </span>
            <span className="text-[8.5px] text-purple-300/90 uppercase tracking-[0.35em] font-bold leading-none">
              Coach + Job Portal
            </span>
          </div>
        </div>

        {/* Desktop Nav Items */}
        <div className="hidden md:flex items-center gap-2 ml-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeKey === item.key;
            return (
              <motion.button
                key={item.key}
                type="button"
                disabled={item.locked}
                title={item.tooltip || item.label}
                onClick={() => handleNavClick(item)}
                whileHover={item.locked ? undefined : { scale: 1.05 }}
                whileTap={item.locked ? undefined : { scale: 0.95 }}
                className={`relative flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold tracking-wide transition-all ${
                  item.locked
                    ? "text-white/35 cursor-not-allowed border border-white/10 bg-white/[0.02]"
                    : isActive
                    ? "text-neon-cyan"
                    : "text-muted-60 hover:text-foreground"
                }`}
              >
                {isActive && !item.locked && (
                  <motion.div
                    layoutId="nav-active"
                    className="absolute inset-0 rounded-full bg-neon-cyan/[0.1] border border-neon-cyan/25"
                    style={{
                      boxShadow:
                        "0 0 20px hsl(186 100% 50% / 0.15), inset 0 0 12px hsl(186 100% 50% / 0.06)",
                    }}
                    transition={spring}
                  />
                )}
                <Icon
                  size={14}
                  className={`relative ${item.locked ? "text-[#ffaa00]/75" : ""}`}
                />
                <span className="relative whitespace-nowrap">{item.label}</span>
                {item.locked && (
                  <span className="relative px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-[#ffaa00]/15 text-[#ffaa00] border border-[#ffaa00]/25">
                    Locked
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>

        {/* Right Side: Candidate Chip + Mobile Toggle */}
        <div className="flex items-center gap-3">
          {candidate && (
            <div className="hidden sm:flex items-center gap-2 glass-ultra rounded-full pl-3 pr-1.5 py-1 border border-neon-cyan/20">
              <span className="w-2 h-2 rounded-full bg-[#39ff14] shadow-[0_0_8px_#39ff14]" />
              <span className="text-xs font-semibold text-white/85 max-w-[170px] truncate">
                {candidate.name || "Candidate"} · {candidate.targetRole}
              </span>
              <button
                onClick={() => {
                  resetSession();
                  navigate("/");
                }}
                title="Start new resume session"
                className="p-1.5 rounded-full hover:bg-white/10 text-white/50 hover:text-white transition-colors"
              >
                <RotateCcw size={12} />
              </button>
            </div>
          )}

          <button
            className="md:hidden flex items-center justify-center p-2 rounded-lg text-muted-60 hover:text-foreground bg-white/5 border border-white/10"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="md:hidden overflow-hidden border-t border-white/5 bg-background/95 backdrop-blur-xl"
          >
            <div className="px-4 py-4 flex flex-col gap-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeKey === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    disabled={item.locked}
                    title={item.tooltip || item.label}
                    onClick={() => handleNavClick(item)}
                    className={`flex items-center justify-between w-full text-left px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                      item.locked
                        ? "text-white/35 bg-white/[0.02] border border-white/5 cursor-not-allowed"
                        : isActive
                        ? "bg-neon-cyan/10 text-neon-cyan border border-neon-cyan/20"
                        : "text-muted-60 hover:bg-white/5 hover:text-foreground"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon size={16} className={item.locked ? "text-[#ffaa00]/75" : ""} />
                      {item.label}
                    </span>
                    {item.locked && (
                      <span className="text-[10px] font-bold uppercase text-[#ffaa00]">Locked</span>
                    )}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.nav>
  );
}
