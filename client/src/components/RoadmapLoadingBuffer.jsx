import { motion } from "framer-motion";
import { RefreshCw, AlertCircle, CheckCircle2, Sparkles } from "lucide-react";
import { BUFFER_STAGES } from "../hooks/useRoadmapLoader.js";

export default function RoadmapLoadingBuffer({
  bufferStage = 0,
  error = "",
  onRetry,
}) {
  if (error) {
    return (
      <div className="aurora-card grain-card p-8 md:p-10 text-center border border-red-500/25">
        <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/25 flex items-center justify-center mx-auto mb-4">
          <AlertCircle size={24} className="text-red-400" />
        </div>
        <h3 className="text-xl font-extrabold font-display text-white mb-2">
          Unable to Load Roadmap &amp; Courses
        </h3>
        <p className="text-sm text-white/65 max-w-md mx-auto mb-6">{error}</p>
        {onRetry && (
          <button type="button" onClick={onRetry} className="btn-primary">
            <RefreshCw size={15} />
            <span>Retry Generation</span>
          </button>
        )}
      </div>
    );
  }

  const pct = Math.min(100, Math.round(((bufferStage + 1) / BUFFER_STAGES.length) * 100));

  return (
    <div className="space-y-6" data-testid="roadmap-loading-buffer">
      {/* Multi-Stage Step Banner */}
      <div className="aurora-card grain-card holo-border p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-neon-cyan/15 border border-neon-cyan/30 flex items-center justify-center">
              <Sparkles size={18} className="text-neon-cyan animate-pulse" />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-neon-cyan font-bold">
                Preparing Your Learning Engine
              </p>
              <h3 className="text-lg font-extrabold font-display text-white">
                {BUFFER_STAGES[bufferStage] || BUFFER_STAGES[0]}
              </h3>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-black bg-neon-cyan/10 border border-neon-cyan/25 text-neon-cyan">
            Step {bufferStage + 1} / {BUFFER_STAGES.length}
          </span>
        </div>

        <div className="progress-bar mb-5">
          <motion.div
            className="progress-fill"
            initial={{ width: "20%" }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.45, ease: "easeOut" }}
          />
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          {BUFFER_STAGES.map((label, idx) => {
            const done = idx < bufferStage;
            const active = idx === bufferStage;
            return (
              <div
                key={label}
                className={`p-3 rounded-xl border flex items-center gap-2.5 text-xs font-semibold transition-all ${
                  active
                    ? "bg-neon-cyan/10 border-neon-cyan/35 text-neon-cyan"
                    : done
                    ? "bg-[#39ff14]/10 border-[#39ff14]/25 text-[#39ff14]"
                    : "glass-subtle border-white/5 text-white/40"
                }`}
              >
                {done ? (
                  <CheckCircle2 size={15} className="shrink-0" />
                ) : (
                  <span
                    className={`w-3.5 h-3.5 rounded-full border-2 shrink-0 ${
                      active
                        ? "border-neon-cyan border-t-transparent animate-spin"
                        : "border-white/25"
                    }`}
                  />
                )}
                <span>{label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Skeleton Layout Cards */}
      <div className="grid md:grid-cols-2 gap-6">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="aurora-card p-6 space-y-4">
            <div className="flex justify-between items-center">
              <div className="h-6 w-24 rounded-full bg-neon-cyan/10 animate-pulse" />
              <div className="h-6 w-28 rounded-full bg-purple-500/10 animate-pulse" />
            </div>
            <div className="h-5 w-3/4 rounded-lg bg-white/10 animate-pulse" />
            <div className="space-y-2.5 pt-2">
              {[95, 88, 82].map((w, li) => (
                <div
                  key={li}
                  className="h-10 rounded-xl bg-white/[0.04] border border-white/5 animate-pulse"
                  style={{ width: `${w}%`, animationDelay: `${li * 0.1}s` }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
