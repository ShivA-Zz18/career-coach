import { useNavigate } from "react-router-dom";
import { Check } from "lucide-react";

const STEPS = [
  { num: 1, label: "Upload Resume", path: "/" },
  { num: 2, label: "Analysis & Required Skills", path: "/" },
  { num: 3, label: "10-Q Resume Quiz", path: "/diagnostic" },
  { num: 4, label: "Roadmap & Courses", path: "/dashboard" },
];

export default function CoachStepper({ activeStep = 1, hasCandidate = false, hasDiagnostic = false }) {
  const navigate = useNavigate();

  const canVisit = (stepNum) => {
    if (stepNum === 1) return true;
    if (stepNum === 2) return hasCandidate;
    if (stepNum === 3) return hasCandidate;
    if (stepNum === 4) return hasCandidate;
    return false;
  };

  return (
    <div className="mb-8 glass-ultra rounded-2xl p-3 md:p-4 border border-white/10">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        {STEPS.map((step) => {
          const isCompleted =
            step.num < activeStep || (step.num === 3 && hasDiagnostic && activeStep > 3);
          const isActive = step.num === activeStep;
          const clickable = canVisit(step.num);

          return (
            <button
              key={step.num}
              type="button"
              disabled={!clickable}
              onClick={() => clickable && navigate(step.path)}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left transition-all ${
                isActive
                  ? "bg-neon-cyan/15 border-neon-cyan/40 text-white shadow-[0_0_20px_hsl(186_100%_50%/0.18)]"
                  : isCompleted
                  ? "bg-[#39ff14]/10 border-[#39ff14]/25 text-[#39ff14] hover:bg-[#39ff14]/15"
                  : clickable
                  ? "glass-subtle border-white/10 text-white/70 hover:border-white/25 hover:text-white"
                  : "bg-white/[0.02] border-white/5 text-white/30 cursor-not-allowed"
              }`}
            >
              <span
                className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                  isActive
                    ? "bg-neon-cyan text-background"
                    : isCompleted
                    ? "bg-[#39ff14] text-background"
                    : "bg-white/10 text-white/60"
                }`}
              >
                {isCompleted ? <Check size={13} /> : step.num}
              </span>
              <span className="text-xs font-bold leading-tight">{step.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
