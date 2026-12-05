import { useNavigate } from "react-router-dom";
import { Sparkles, ArrowRight, Briefcase, RefreshCw, Zap } from "lucide-react";
import { useCandidate } from "../context/CandidateContext.jsx";
import { useProgressionStore } from "../hooks/useProgressionStore.js";
import { useRoadmapLoader } from "../hooks/useRoadmapLoader.js";
import CoachStepper from "../components/CoachStepper.jsx";
import SkillGapCard from "../components/SkillGapCard.jsx";
import RoadmapTimeline from "../components/RoadmapTimeline.jsx";
import PlaylistCard from "../components/PlaylistCard.jsx";
import RoadmapLoadingBuffer from "../components/RoadmapLoadingBuffer.jsx";

export default function DashboardPage() {
  const navigate = useNavigate();
  const {
    candidateId,
    candidate,
    diagnosticResult,
    completedTasks,
    toggleTaskComplete,
  } = useCandidate();
  const { roadmapUnlocked } = useProgressionStore();

  const {
    roadmap,
    courses,
    isLoading,
    bufferStage,
    error,
    cacheStatus,
    retry,
  } = useRoadmapLoader({
    enabled: Boolean(candidateId && roadmapUnlocked),
    dailyStudyHours: 2,
  });

  if (!candidateId) {
    return (
      <div className="page-container max-w-4xl">
        <CoachStepper activeStep={4} hasCandidate={false} hasDiagnostic={false} />
        <div className="aurora-card grain-card p-10 text-center">
          <Sparkles size={40} className="text-neon-cyan mx-auto mb-4" />
          <h2 className="text-2xl font-extrabold font-display text-white mb-2">
            Start Career Coach From Step 1
          </h2>
          <p className="text-white/60 text-sm mb-6">
            Upload your resume first to unlock your skill gap report, 4-week roadmap, and curated learning playlists.
          </p>
          <button onClick={() => navigate("/")} className="btn-primary">
            Step 1: Upload Resume <ArrowRight size={16} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container max-w-6xl space-y-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 bg-gradient-to-r from-[#00d4ff]/10 to-[#39ff14]/10 border border-[#00d4ff]/20 text-[#00d4ff] text-[11px] font-black tracking-[0.2em] uppercase px-4 py-1.5 rounded-full mb-4">
            <Sparkles size={13} className="text-[#39ff14]" />
            Step 4 · Skill Gaps, 4-Week Roadmap &amp; Courses
          </div>
          <h1 className="text-3xl md:text-5xl font-black font-display text-gradient-animate">
            Your Personalized Action Plan
          </h1>
          <p className="text-white/60 text-sm md:text-base mt-2">
            {candidate?.name || "Candidate"} · Target Role:{" "}
            <strong className="text-white">{candidate?.targetRole}</strong> · Domain:{" "}
            <strong className="text-neon-cyan">{candidate?.domain}</strong>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {cacheStatus && !isLoading && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold bg-[#39ff14]/10 border border-[#39ff14]/25 text-[#39ff14]">
              <Zap size={12} />
              {cacheStatus === "cached-instant" || cacheStatus === "server-cached"
                ? "Instant Cached Plan"
                : "Freshly Generated"}
            </span>
          )}
          <button
            type="button"
            disabled={isLoading}
            onClick={retry}
            className="btn-secondary !py-2 !px-3.5 !text-xs"
            title="Regenerate roadmap & courses"
          >
            <RefreshCw size={13} className={isLoading ? "animate-spin" : ""} />
            <span>Regenerate</span>
          </button>
        </div>
      </div>

      {/* Unified Stepper */}
      <CoachStepper
        activeStep={4}
        hasCandidate={Boolean(candidate)}
        hasDiagnostic={Boolean(diagnosticResult)}
      />

      {/* Verified Skill Gap Report */}
      <SkillGapCard
        verifiedSkills={candidate?.verifiedSkills || []}
        needsRevisionSkills={candidate?.needsRevisionSkills || []}
        missingSkills={candidate?.missingSkills || []}
        claimedSkills={candidate?.claimedSkills || []}
        pillarScores={diagnosticResult?.pillarScores || candidate?.pillarScores}
      />

      {/* Deterministic Loading Buffer / Error Retry OR Loaded Plan */}
      {isLoading || error ? (
        <RoadmapLoadingBuffer
          bufferStage={bufferStage}
          error={error}
          onRetry={retry}
        />
      ) : (
        <>
          <RoadmapTimeline
            weeks={roadmap}
            completedTasks={completedTasks}
            onToggleTask={toggleTaskComplete}
          />

          <section className="space-y-6">
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-purple-300 font-bold mb-1">
                Curated Courses to Close Your Skill Gaps
              </p>
              <h2 className="text-2xl md:text-3xl font-extrabold font-display text-white">
                YouTube Playlists &amp; Free Courses
              </h2>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {courses.map((course, idx) => (
                <PlaylistCard key={course.id || idx} course={course} index={idx} />
              ))}
            </div>
          </section>
        </>
      )}

      {/* Bridge CTA to Separate Feature: Job & Internship Portal */}
      <div className="aurora-card grain-card holo-border p-6 md:p-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#39ff14] font-bold mb-1">
            Next Feature · Job &amp; Internship Portal
          </p>
          <h3 className="text-xl md:text-2xl font-extrabold font-display text-white">
            Ready to Explore Ranked Jobs &amp; Internships?
          </h3>
          <p className="text-sm text-white/60 mt-1">
            Search curated verified Internships and Entry-Level Jobs ranked by % Match against your skills.
          </p>
        </div>

        <button onClick={() => navigate("/jobs")} className="btn-primary">
          <Briefcase size={16} />
          <span>Open Job &amp; Internship Portal</span>
          <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}
