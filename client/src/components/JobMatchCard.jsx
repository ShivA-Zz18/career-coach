import { useState, useCallback, useRef } from "react";
import { motion } from "framer-motion";
import { Briefcase, MapPin, Laptop, IndianRupee, ChevronRight, GraduationCap, ShieldCheck, Clock } from "lucide-react";

const SPRING_TRANSITION = { type: "spring", stiffness: 100, damping: 12 };

const SCORE_COLOR = (score) => {
  if (score >= 80) return "#39ff14";
  if (score >= 50) return "#ffaa00";
  return "#f87171";
};

const SCORE_LABEL = (score) => {
  if (score >= 80) return "High Match";
  if (score >= 50) return "Moderate";
  return "Skill Gap";
};

const ScoreOrb = ({ score }) => {
  const safeScore = Number.isFinite(score) ? score : 0;
  const color = SCORE_COLOR(safeScore);
  return (
    <div className="relative w-16 h-16 flex-shrink-0 flex items-center justify-center">
      <svg viewBox="0 0 52 52" width="64" height="64" className="absolute drop-shadow-2xl">
        <circle cx="26" cy="26" r="22" stroke="rgba(255,255,255,0.05)" strokeWidth="4" fill="none" />
        <motion.circle
          cx="26"
          cy="26"
          r="22"
          stroke={color}
          strokeWidth="4.5"
          fill="none"
          strokeLinecap="round"
          transform="rotate(-90 26 26)"
          initial={{ strokeDasharray: "0 138" }}
          animate={{ strokeDasharray: `${(safeScore / 100) * 138} 138` }}
          transition={{ duration: 1.3, ease: "easeOut" }}
          style={{ filter: `drop-shadow(0 0 8px ${color}80)` }}
        />
      </svg>
      <div className="flex flex-col items-center justify-center z-10">
        <span
          className="text-sm font-black tracking-tight"
          style={{ color, textShadow: `0 0 15px ${color}` }}
        >
          {safeScore}%
        </span>
      </div>
    </div>
  );
};

export default function JobMatchCard({ job, index = 0, showMatchScore = true }) {
  const cardRef = useRef(null);
  const [spotlight, setSpotlight] = useState({ x: "50%", y: "50%" });

  const handleMouseMove = useCallback((e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setSpotlight({ x: `${x}%`, y: `${y}%` });
  }, []);

  const displayScore =
    job.matchPercentage > 0
      ? job.matchPercentage
      : job.claimedMatchPercentage || 0;
  const isVerifiedScore = job.matchPercentage > 0;
  const isInternship = job.opportunityType === "Internship";

  return (
    <motion.div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...SPRING_TRANSITION, delay: index * 0.05 }}
      whileHover={{ y: -6, scale: 1.015 }}
      whileTap={{ scale: 0.995 }}
      className="relative rounded-2xl p-[1px] overflow-hidden group"
      style={{
        background: "linear-gradient(135deg, rgba(255,255,255,0.15) 0%, rgba(255,255,255,0) 100%)",
        boxShadow: "0 10px 40px -10px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.06)",
        transition:
          "box-shadow 500ms cubic-bezier(0.16,1,0.3,1), transform 500ms cubic-bezier(0.16,1,0.3,1)",
      }}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-[#060b17]/95 to-[#040711]/95 backdrop-blur-3xl rounded-2xl" />

      {/* Mouse-tracking spotlight */}
      <div
        className="absolute inset-0 pointer-events-none z-[2] opacity-0 group-hover:opacity-100 rounded-2xl"
        style={{
          background: `radial-gradient(500px circle at ${spotlight.x} ${spotlight.y}, rgba(0,210,255,0.07), transparent 55%)`,
          transition: "opacity 400ms cubic-bezier(0.16,1,0.3,1)",
        }}
      />

      <div className="relative z-10 p-6 md:p-7 flex flex-col h-full rounded-[15px]">
        {/* Header */}
        <div className="flex justify-between items-start gap-4 mb-5">
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <p className="text-xs font-bold uppercase tracking-widest text-neon-cyan/80">
                {job.company} · {job.domain}
              </p>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#39ff14]/10 border border-[#39ff14]/25 text-[#39ff14]">
                <ShieldCheck size={11} />
                {job.verifiedSource || job.source || "Verified Source"}
              </span>
              {job.recencyLabel && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-white/5 border border-white/10 text-white/60">
                  <Clock size={10} />
                  {job.recencyLabel}
                </span>
              )}
            </div>
            <h3 className="text-xl md:text-2xl font-extrabold text-white mb-3 tracking-tight group-hover:text-[#00d4ff] transition-colors duration-300">
              {job.title}
            </h3>

            <div className="flex flex-wrap gap-2 text-[11px] font-bold uppercase tracking-wide">
              <span
                className={`flex items-center gap-1.5 px-3 py-1 rounded-lg border ${
                  isInternship
                    ? "bg-[#00d4ff]/10 border-[#00d4ff]/25 text-[#00d4ff]"
                    : "bg-[#39ff14]/10 border-[#39ff14]/25 text-[#39ff14]"
                }`}
              >
                {isInternship ? <GraduationCap size={13} /> : <Briefcase size={13} />}
                {job.opportunityType}
              </span>
              <span className="flex items-center gap-1.5 px-3 py-1 rounded-lg border bg-white/5 border-white/10 text-white/80">
                <MapPin size={13} />
                {job.location}
              </span>
              <span className="flex items-center gap-1.5 px-3 py-1 rounded-lg border bg-purple-500/10 border-purple-400/20 text-purple-300">
                <Laptop size={13} />
                {job.workMode} · {job.locationScope}
              </span>
              {job.stipendOrSalary && (
                <span className="flex items-center gap-1 px-3 py-1 rounded-lg border bg-[#ffaa00]/10 border-[#ffaa00]/20 text-[#ffaa00]">
                  <IndianRupee size={12} />
                  {job.stipendOrSalary}
                </span>
              )}
            </div>
          </div>

          {showMatchScore && <ScoreOrb score={displayScore} />}
        </div>

        {/* Progress bar (shown when matching against a candidate profile) */}
        {showMatchScore && (
          <div className="flex items-center gap-4 mb-5 bg-black/25 p-3 rounded-xl border border-white/5">
            <div className="flex-1 h-2 bg-white/5 rounded-full overflow-hidden shadow-inner">
              <motion.div
                className="h-full rounded-full shadow-[0_0_10px_currentColor]"
                style={{
                  background: SCORE_COLOR(displayScore),
                  color: SCORE_COLOR(displayScore),
                }}
                initial={{ width: 0 }}
                animate={{ width: `${displayScore}%` }}
                transition={{ duration: 1, delay: index * 0.05 + 0.15, ease: "easeOut" }}
              />
            </div>
            <span
              className="text-xs font-black uppercase tracking-wider text-right whitespace-nowrap"
              style={{ color: SCORE_COLOR(displayScore) }}
            >
              {isVerifiedScore ? SCORE_LABEL(displayScore) : `${displayScore}% Claimed Match`}
            </span>
          </div>
        )}

        {/* Description */}
        <p className="text-sm text-white/70 leading-relaxed mb-5 pl-4 border-l-2 border-white/10 group-hover:border-[#00d4ff]/40 transition-colors">
          {job.description}
        </p>

        {/* Skill Breakdown (or Required Skills when browsing standalone) */}
        <div className="flex flex-wrap gap-2 mb-6">
          {showMatchScore ? (
            <>
              {(job.matchedSkills || []).map((skill) => (
                <span
                  key={`m-${skill}`}
                  className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#39ff14]/10 border border-[#39ff14]/25 text-[#39ff14]"
                >
                  ✓ {skill}
                </span>
              ))}
              {(job.missingRequiredSkills || []).map((skill) => (
                <span
                  key={`g-${skill}`}
                  className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#ec4899]/10 border border-[#ec4899]/25 text-pink-300"
                >
                  Gap: {skill}
                </span>
              ))}
            </>
          ) : (
            (job.requiredSkills || []).map((skill) => (
              <span
                key={`req-${skill}`}
                className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-neon-cyan/10 border border-neon-cyan/25 text-neon-cyan"
              >
                {skill}
              </span>
            ))
          )}
        </div>

        {/* Apply CTA */}
        {job.applyUrl && (
          <motion.a
            href={job.applyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-auto group/btn inline-flex items-center justify-center gap-2 self-start bg-gradient-to-r from-[#ec4899] via-[#d946ef] to-[#8b5cf6] text-white font-black text-sm uppercase tracking-wider px-7 py-3 rounded-xl border border-white/20"
            style={{
              boxShadow: "0 0 25px rgba(236,72,153,0.35), inset 0 1px 0 rgba(255,255,255,0.15)",
            }}
            whileHover={{
              scale: 1.04,
              y: -2,
              boxShadow: "0 0 40px rgba(236,72,153,0.65), inset 0 1px 0 rgba(255,255,255,0.2)",
            }}
            whileTap={{ scale: 0.97 }}
          >
            <span>Apply Opportunity</span>
            <ChevronRight size={16} className="group-hover/btn:translate-x-1 transition-transform" />
          </motion.a>
        )}
      </div>
    </motion.div>
  );
}
