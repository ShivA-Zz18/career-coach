import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Lock, FileText, BrainCircuit, CheckCircle2, ArrowRight, ShieldAlert } from "lucide-react";
import { useProgressionStore } from "../hooks/useProgressionStore.js";

/**
 * Hard route and UI lock protecting /dashboard and /roadmap until
 * `resumeAnalyzed === true && quizPassed === true`.
 */
export default function RoadmapGuard({ children }) {
  const navigate = useNavigate();
  const {
    resumeAnalyzed,
    quizPassed,
    roadmapUnlocked,
    hasAttemptedQuiz,
    latestScore,
    passThreshold,
    lockReason,
  } = useProgressionStore();

  if (roadmapUnlocked) {
    return children;
  }

  return (
    <div className="page-container max-w-3xl" data-testid="roadmap-locked-gate">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="aurora-card grain-card holo-border p-8 md:p-10 text-center"
      >
        <div className="w-16 h-16 rounded-2xl bg-[#ffaa00]/10 border border-[#ffaa00]/30 flex items-center justify-center mx-auto mb-5 shadow-[0_0_30px_rgba(255,170,0,0.18)]">
          <Lock size={28} className="text-[#ffaa00]" />
        </div>

        <div className="inline-flex items-center gap-2 bg-[#ffaa00]/10 border border-[#ffaa00]/25 text-[#ffaa00] text-[11px] font-black tracking-[0.2em] uppercase px-4 py-1.5 rounded-full mb-4">
          <ShieldAlert size={13} />
          Roadmap &amp; Courses Locked
        </div>

        <h1 className="text-2xl md:text-3xl font-black font-display text-white mb-3">
          Complete Required Verification Steps
        </h1>
        <p className="text-sm md:text-base text-white/65 max-w-xl mx-auto mb-8">
          {lockReason}
        </p>

        {/* Progression Gate Checklist */}
        <div className="grid sm:grid-cols-2 gap-4 text-left mb-8">
          <div
            className={`p-4 rounded-xl border ${
              resumeAnalyzed
                ? "bg-[#39ff14]/10 border-[#39ff14]/25"
                : "glass-subtle border-white/10"
            }`}
          >
            <div className="flex items-center gap-2 mb-1.5">
              {resumeAnalyzed ? (
                <CheckCircle2 size={16} className="text-[#39ff14]" />
              ) : (
                <FileText size={16} className="text-neon-cyan" />
              )}
              <span className="text-xs font-black uppercase tracking-wider text-white">
                Step 1 · Resume Analysis
              </span>
            </div>
            <p className="text-xs text-white/60">
              {resumeAnalyzed
                ? "Completed — skills and target-role gaps extracted."
                : "Upload your PDF/DOCX/TXT resume or paste resume text."}
            </p>
          </div>

          <div
            className={`p-4 rounded-xl border ${
              quizPassed
                ? "bg-[#39ff14]/10 border-[#39ff14]/25"
                : "glass-subtle border-[#ffaa00]/25"
            }`}
          >
            <div className="flex items-center gap-2 mb-1.5">
              {quizPassed ? (
                <CheckCircle2 size={16} className="text-[#39ff14]" />
              ) : (
                <BrainCircuit size={16} className="text-[#ffaa00]" />
              )}
              <span className="text-xs font-black uppercase tracking-wider text-white">
                Step 2 · Quiz Score &ge; {passThreshold}%
              </span>
            </div>
            <p className="text-xs text-white/60">
              {hasAttemptedQuiz && typeof latestScore === "number"
                ? `Last attempt: ${latestScore}% (minimum ${passThreshold}% required).`
                : `Pass the 10-question diagnostic quiz (${passThreshold}%+ required).`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-3">
          {!resumeAnalyzed ? (
            <button onClick={() => navigate("/")} className="btn-primary">
              <span>Go to Step 1: Resume Analysis</span>
              <ArrowRight size={16} />
            </button>
          ) : (
            <>
              <button onClick={() => navigate("/")} className="btn-secondary">
                Review Resume Analysis
              </button>
              <button onClick={() => navigate("/diagnostic")} className="btn-primary">
                <span>{hasAttemptedQuiz ? "Retake Diagnostic Quiz" : "Take Diagnostic Quiz"}</span>
                <ArrowRight size={16} />
              </button>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}
