import { useCallback, useRef } from "react";
import { motion } from "framer-motion";
import { PlayCircle, BookOpen, ExternalLink, Sparkles } from "lucide-react";

export default function PlaylistCard({ course, index = 0 }) {
  const cardRef = useRef(null);
  const handleMouseMove = useCallback((e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    cardRef.current.style.setProperty("--mouse-x", `${e.clientX - rect.left}px`);
    cardRef.current.style.setProperty("--mouse-y", `${e.clientY - rect.top}px`);
  }, []);

  const isYouTube = (course.provider || "").toLowerCase().includes("youtube");

  return (
    <motion.div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 160, damping: 18, delay: index * 0.06 }}
      whileHover={{ y: -5, scale: 1.015 }}
      className="aurora-card mouse-spotlight grain-card p-6 flex flex-col justify-between h-full group"
    >
      <div className="relative z-10">
        <div className="flex items-center justify-between gap-2 mb-4">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border ${
              isYouTube
                ? "bg-pink-500/10 border-pink-400/25 text-pink-300"
                : "bg-neon-cyan/10 border-neon-cyan/25 text-neon-cyan"
            }`}
          >
            {isYouTube ? <PlayCircle size={13} /> : <BookOpen size={13} />}
            {course.provider || "Curated Resource"}
          </span>

          {course.targetSkill && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#ffaa00]/10 border border-[#ffaa00]/20 text-[#ffaa00]">
              <Sparkles size={11} />
              {course.targetSkill}
            </span>
          )}
        </div>

        {course.thumbnail && (
          <div className="rounded-xl overflow-hidden border border-white/10 mb-4 h-36 bg-black/30">
            <img
              src={course.thumbnail}
              alt={course.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
          </div>
        )}

        <h4 className="text-lg font-extrabold text-white mb-2 group-hover:text-neon-cyan transition-colors line-clamp-2">
          {course.title}
        </h4>

        {course.channel && (
          <p className="text-xs font-semibold text-white/50 mb-2">
            By {course.channel}
            {course.videoCount ? ` · ${course.videoCount} videos` : ""}
          </p>
        )}

        {course.description && (
          <p className="text-sm text-white/65 leading-relaxed mb-5 line-clamp-3">
            {course.description}
          </p>
        )}
      </div>

      {course.url && (
        <a
          href={course.url}
          target="_blank"
          rel="noopener noreferrer"
          className="relative z-10 btn-secondary w-full justify-center mt-2"
        >
          <span>Open Resource</span>
          <ExternalLink size={14} />
        </a>
      )}
    </motion.div>
  );
}
