import { useCallback, useRef } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, AlertTriangle, XCircle, Sparkles } from "lucide-react";

const PillarOrb = ({ label, score, color }) => (
  <div className="glass-subtle p-4 flex items-center gap-4 border border-white/5">
    <div className="relative w-14 h-14 flex-shrink-0 flex items-center justify-center">
      <svg viewBox="0 0 52 52" width="56" height="56" className="absolute">
        <circle cx="26" cy="26" r="21" stroke="rgba(255,255,255,0.06)" strokeWidth="4" fill="none" />
        <motion.circle
          cx="26"
          cy="26"
          r="21"
          stroke={color}
          strokeWidth="4.5"
          fill="none"
          strokeLinecap="round"
          transform="rotate(-90 26 26)"
          initial={{ strokeDasharray: "0 132" }}
          animate={{ strokeDasharray: `${((score || 0) / 100) * 132} 132` }}
          transition={{ duration: 1.2, ease: "easeOut" }}
          style={{ filter: `drop-shadow(0 0 6px ${color}90)` }}
        />
      </svg>
      <span className="text-xs font-black" style={{ color }}>
        {score ?? 0}%
      </span>
    </div>
    <div>
      <p className="text-[11px] uppercase tracking-widest text-white/45 font-bold">{label}</p>
      <p className="text-sm font-bold text-white/90 mt-0.5">
        {(score ?? 0) >= 70 ? "Strong" : (score ?? 0) >= 40 ? "Moderate" : "Needs Focus"}
      </p>
    </div>
  </div>
);

const SkillPillGroup = ({ title, icon: Icon, skills = [], emptyText, badgeStyle }) => (
  <div className="glass-subtle p-4 border border-white/5">
    <div className="flex items-center gap-2 mb-3">
      <Icon size={15} className={badgeStyle.iconClass} />
      <h4 className="text-xs font-bold uppercase tracking-widest text-white/80">{title}</h4>
      <span className="ml-auto text-[11px] font-bold text-white/40">{skills.length}</span>
    </div>
    {skills.length === 0 ? (
      <p className="text-xs text-white/35 italic">{emptyText}</p>
    ) : (
      <div className="flex flex-wrap gap-2">
        {skills.map((skill) => (
          <span
            key={skill}
            className={`px-3 py-1 rounded-full text-xs font-semibold border ${badgeStyle.pillClass}`}
          >
            {skill}
          </span>
        ))}
      </div>
    )}
  </div>
);

export default function SkillGapCard({
  verifiedSkills = [],
  needsRevisionSkills = [],
  missingSkills = [],
  claimedSkills = [],
  pillarScores = null,
}) {
  const cardRef = useRef(null);
  const handleMouseMove = useCallback((e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    cardRef.current.style.setProperty("--mouse-x", `${e.clientX - rect.left}px`);
    cardRef.current.style.setProperty("--mouse-y", `${e.clientY - rect.top}px`);
  }, []);

  return (
    <motion.div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 24 }}
      className="aurora-card mouse-spotlight grain-card holo-border p-6 md:p-8"
    >
      <div className="relative z-10">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-neon-cyan font-bold mb-1">
              Step 4 · Skill Gap Analysis
            </p>
            <h3 className="text-xl md:text-2xl font-extrabold font-display text-white">
              Verified Skill Readiness
            </h3>
          </div>
          <span className="px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-neon-cyan/10 border border-neon-cyan/25 text-neon-cyan">
            {verifiedSkills.length} Verified · {missingSkills.length + needsRevisionSkills.length} Gaps
          </span>
        </div>

        {pillarScores && (
          <div className="grid sm:grid-cols-3 gap-4 mb-6">
            <PillarOrb label="Aptitude" score={pillarScores.aptitude} color="#00d4ff" />
            <PillarOrb label="Problem-Solving" score={pillarScores.problemSolving} color="#a855f7" />
            <PillarOrb label="Resume-Tech" score={pillarScores.resumeTech} color="#39ff14" />
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-4">
          <SkillPillGroup
            title="Verified Skills (Strengths)"
            icon={CheckCircle2}
            skills={verifiedSkills}
            emptyText="Complete the 10-Q Diagnostic to verify claimed skills."
            badgeStyle={{
              iconClass: "text-[#39ff14]",
              pillClass: "bg-[#39ff14]/10 border-[#39ff14]/25 text-[#39ff14]",
            }}
          />
          <SkillPillGroup
            title="Needs Revision"
            icon={AlertTriangle}
            skills={needsRevisionSkills}
            emptyText="No weak claimed skills flagged."
            badgeStyle={{
              iconClass: "text-[#ffaa00]",
              pillClass: "bg-[#ffaa00]/10 border-[#ffaa00]/25 text-[#ffaa00]",
            }}
          />
          <SkillPillGroup
            title="Missing Target Role Skills"
            icon={XCircle}
            skills={missingSkills}
            emptyText="Run diagnostic to detect target-role skill gaps."
            badgeStyle={{
              iconClass: "text-[#ec4899]",
              pillClass: "bg-[#ec4899]/10 border-[#ec4899]/25 text-pink-300",
            }}
          />
          <SkillPillGroup
            title="Claimed From Resume"
            icon={Sparkles}
            skills={claimedSkills}
            emptyText="No resume skills extracted yet."
            badgeStyle={{
              iconClass: "text-[#00d4ff]",
              pillClass: "bg-[#00d4ff]/10 border-[#00d4ff]/25 text-[#00d4ff]",
            }}
          />
        </div>
      </div>
    </motion.div>
  );
}
