import { motion } from "framer-motion";
import { Calendar, CheckSquare, Square, Flame, Target, PlayCircle, ExternalLink } from "lucide-react";

export default function RoadmapTimeline({
  weeks = [],
  completedTasks = [],
  onToggleTask,
}) {
  const allTaskKeys = weeks.flatMap((w, wi) =>
    (w.tasks || []).map((_, ti) => `w${w.week || wi + 1}-t${ti}`)
  );
  const completedCount = allTaskKeys.filter((k) => completedTasks.includes(k)).length;
  const totalCount = allTaskKeys.length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Progress & Streak Tracker Header */}
      <div className="aurora-card grain-card p-6 border border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-neon-cyan font-bold mb-1">
              Step 6 · Personalized Learning Roadmap & Daily Tracker
            </p>
            <h3 className="text-xl font-extrabold font-display text-white">
              4-Week Action Plan
            </h3>
          </div>

          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#ffaa00]/10 border border-[#ffaa00]/25 text-[#ffaa00]">
              <Flame size={14} />
              {completedCount > 0 ? `${completedCount} Day Streak Active` : "Start Today"}
            </span>
            <span className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#39ff14]/10 border border-[#39ff14]/25 text-[#39ff14]">
              {completedCount} / {totalCount} Tasks ({progressPct}%)
            </span>
          </div>
        </div>

        <div className="progress-bar">
          <motion.div
            className="progress-fill"
            initial={{ width: 0 }}
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.7, ease: "easeOut" }}
          />
        </div>
      </div>

      {/* 4-Week Milestone Cards */}
      <div className="grid md:grid-cols-2 gap-6">
        {weeks.map((weekObj, wi) => {
          const weekNum = weekObj.week || wi + 1;
          return (
            <motion.div
              key={weekNum}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 200, damping: 22, delay: wi * 0.08 }}
              className="aurora-card mouse-spotlight grain-card p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-neon-cyan/10 border border-neon-cyan/25 text-neon-cyan">
                    <Calendar size={13} /> Week {weekNum}
                  </span>
                  {weekObj.focusSkill && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-purple-300 bg-purple-500/10 border border-purple-400/20 px-2.5 py-1 rounded-full">
                      <Target size={12} /> {weekObj.focusSkill}
                    </span>
                  )}
                </div>

                <h4 className="text-lg font-extrabold text-white mb-2">
                  {weekObj.title || `Week ${weekNum} Focus`}
                </h4>
                {weekObj.milestone && (
                  <p className="text-xs text-white/55 mb-4 border-l-2 border-neon-cyan/30 pl-3">
                    Milestone: {weekObj.milestone}
                  </p>
                )}

                <div className="space-y-2.5">
                  {(weekObj.tasks || []).map((taskText, ti) => {
                    const taskKey = `w${weekNum}-t${ti}`;
                    const done = completedTasks.includes(taskKey);
                    return (
                      <button
                        key={taskKey}
                        type="button"
                        onClick={() => onToggleTask?.(taskKey)}
                        className={`w-full text-left p-3 rounded-xl border flex items-start gap-3 transition-all ${
                          done
                            ? "bg-[#39ff14]/10 border-[#39ff14]/25 text-white/70 line-through"
                            : "glass-subtle border-white/5 hover:border-neon-cyan/30 text-white/85"
                        }`}
                      >
                        {done ? (
                          <CheckSquare size={16} className="text-[#39ff14] shrink-0 mt-0.5" />
                        ) : (
                          <Square size={16} className="text-neon-cyan/70 shrink-0 mt-0.5" />
                        )}
                        <span className="text-sm leading-snug">{taskText}</span>
                      </button>
                    );
                  })}
                </div>

                {Array.isArray(weekObj.playlists) && weekObj.playlists.length > 0 && (
                  <div className="mt-4 pt-3.5 border-t border-white/10 space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-[0.18em] text-pink-300 flex items-center gap-1.5">
                      <PlayCircle size={13} className="text-pink-400" />
                      Suggested YouTube Playlists
                    </p>
                    <div className="space-y-2">
                      {weekObj.playlists.slice(0, 2).map((pl, pi) => (
                        <a
                          key={pl.playlistId || pl.url || pi}
                          href={pl.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-pink-500/[0.07] border border-pink-400/20 hover:border-pink-400/45 hover:bg-pink-500/[0.13] transition-all group/yt"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white group-hover/yt:text-pink-200 truncate">
                              {pl.title}
                            </p>
                            <p className="text-[10px] text-white/55 truncate">
                              YouTube Playlist · {pl.channelTitle || pl.channel || "Curated Track"}
                            </p>
                          </div>
                          <ExternalLink size={13} className="text-pink-300 shrink-0" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
