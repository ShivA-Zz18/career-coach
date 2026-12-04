import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Sparkles, ArrowRight, Briefcase } from "lucide-react";
import { generateRoadmap, getRecommendedCourses } from "../services/api.js";
import { useCandidate } from "../context/CandidateContext.jsx";
import CoachStepper from "../components/CoachStepper.jsx";
import SkillGapCard from "../components/SkillGapCard.jsx";
import RoadmapTimeline from "../components/RoadmapTimeline.jsx";
import PlaylistCard from "../components/PlaylistCard.jsx";

function buildFallbackRoadmap(gaps) {
  const g1 = gaps[0] || "Core Backend APIs";
  const g2 = gaps[1] || "TypeScript & Testing";
  const g3 = gaps[2] || "Docker & Cloud Basics";
  const g4 = gaps[3] || "Mock Interviews & Portfolio";

  return [
    {
      week: 1,
      title: `Strengthen ${g1}`,
      focusSkill: g1,
      milestone: `Build a small CRUD + validation module using ${g1}`,
      tasks: [
        `Review fundamentals and core patterns of ${g1}`,
        `Complete 3 hands-on exercises targeting ${g1}`,
        "Push clean documented code to GitHub",
      ],
    },
    {
      week: 2,
      title: `Master ${g2}`,
      focusSkill: g2,
      milestone: `Refactor one existing project with ${g2}`,
      tasks: [
        `Study ${g2} best practices and edge-case handling`,
        "Add automated checks or schema validation",
        "Solve 5 timed problem-solving questions",
      ],
    },
    {
      week: 3,
      title: `Deploy with ${g3}`,
      focusSkill: g3,
      milestone: "Containerize and test your full-stack project",
      tasks: [
        `Set up environment templates and ${g3} workflow`,
        "Verify API error handling and caching",
        "Record a 2-minute demo walkthrough",
      ],
    },
    {
      week: 4,
      title: `Target Role Readiness & ${g4}`,
      focusSkill: g4,
      milestone: "Apply to top matched internships & entry-level roles",
      tasks: [
        "Update resume with newly verified projects & skills",
        "Complete 2 mock technical interviews",
        "Apply via the Job & Internship Portal",
      ],
    },
  ];
}

function buildFallbackCourses(gaps) {
  const skills = gaps.length > 0 ? gaps : ["React", "Node.js", "Docker", "SQL"];
  return skills.slice(0, 4).map((skill, idx) => ({
    id: `fallback-${idx}`,
    targetSkill: skill,
    provider: idx % 2 === 0 ? "YouTube Playlist" : "freeCodeCamp / NPTEL",
    title: `${skill} Complete Practical Course & Project Track`,
    channel: idx % 2 === 0 ? "freeCodeCamp.org" : "NPTEL / Official Docs",
    description: `Structured learning playlist curated to close your skill gap in ${skill} with real coding walkthroughs.`,
    url:
      idx % 2 === 0
        ? `https://www.youtube.com/results?search_query=${encodeURIComponent(skill + " full course playlist")}`
        : `https://www.freecodecamp.org/news/search/?query=${encodeURIComponent(skill)}`,
  }));
}

function normalizeRoadmapWeeks(rawWeeks) {
  if (!Array.isArray(rawWeeks)) return [];
  return rawWeeks.map((w, idx) => {
    const tasks = Array.isArray(w.days)
      ? w.days.map(
          (d) =>
            `Day ${d.day}: ${d.topic || "Study"}${
              Array.isArray(d.tasks) && d.tasks[0] ? ` — ${d.tasks[0]}` : ""
            }`
        )
      : Array.isArray(w.tasks)
      ? w.tasks
      : [];

    return {
      week: w.week || idx + 1,
      title: w.objective || w.title || `Week ${idx + 1} Focus`,
      focusSkill: Array.isArray(w.skills) ? w.skills.join(", ") : w.focusSkill || "",
      milestone: w.milestone || "",
      tasks,
    };
  });
}

function normalizeCourseItems(rawGroups, fallbackGaps) {
  if (!Array.isArray(rawGroups) || rawGroups.length === 0) {
    return buildFallbackCourses(fallbackGaps);
  }

  const cards = [];
  rawGroups.forEach((group, gi) => {
    if (Array.isArray(group.playlists) && group.playlists.length > 0) {
      group.playlists.slice(0, 2).forEach((p, pi) => {
        cards.push({
          id: p.playlistId || `yt-${gi}-${pi}`,
          targetSkill: group.skill,
          provider: "YouTube Playlist",
          title: p.title || `${group.skill} Playlist`,
          channel: p.channelTitle || "YouTube",
          thumbnail: p.thumbnail || null,
          description: `Curated YouTube playlist for ${group.skill}.`,
          url: p.url,
        });
      });
    } else if (group.title && group.url) {
      cards.push(group);
    } else if (group.skill) {
      cards.push(...buildFallbackCourses([group.skill]));
    }
  });

  return cards.length > 0 ? cards : buildFallbackCourses(fallbackGaps);
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const {
    candidateId,
    candidate,
    diagnosticResult,
    roadmap,
    courses,
    completedTasks,
    setRoadmap,
    setCourses,
    toggleTaskComplete,
  } = useCandidate();

  useEffect(() => {
    if (!candidateId) return;

    const gaps = [
      ...(candidate?.needsRevisionSkills || []),
      ...(candidate?.missingSkills || []),
    ];

    const loadRoadmapAndCourses = async () => {
      try {
        const rRes = await generateRoadmap(candidateId, 2);
        const weeks =
          rRes.data?.data?.weeks || rRes.data?.roadmap?.weeks || rRes.data?.weeks;
        if (Array.isArray(weeks) && weeks.length > 0) {
          setRoadmap(normalizeRoadmapWeeks(weeks));
        } else {
          setRoadmap(buildFallbackRoadmap(gaps));
        }
      } catch {
        if (!roadmap) setRoadmap(buildFallbackRoadmap(gaps));
      }

      try {
        const cRes = await getRecommendedCourses(candidateId);
        const list = cRes.data?.data || cRes.data?.courses || cRes.data?.playlists;
        if (Array.isArray(list) && list.length > 0) {
          setCourses(normalizeCourseItems(list, gaps));
        } else {
          setCourses(buildFallbackCourses(gaps));
        }
      } catch {
        if (courses.length === 0) setCourses(buildFallbackCourses(gaps));
      }
    };

    loadRoadmapAndCourses();
  }, [candidateId, candidate?.needsRevisionSkills, candidate?.missingSkills]); // eslint-disable-line react-hooks/exhaustive-deps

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
        pillarScores={diagnosticResult?.pillarScores}
      />

      {/* 4-Week Roadmap & Daily Tracker */}
      <RoadmapTimeline
        weeks={roadmap || []}
        completedTasks={completedTasks}
        onToggleTask={toggleTaskComplete}
      />

      {/* Curated YouTube Playlists & Free Courses */}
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
            Search curated Internships and Entry-Level Jobs ranked by % Match against your skills.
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
