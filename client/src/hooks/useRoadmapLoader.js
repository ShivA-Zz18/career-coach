import { useState, useEffect, useCallback, useRef } from "react";
import { generateRoadmap, getRecommendedCourses } from "../services/api.js";
import { useCandidate } from "../context/CandidateContext.jsx";

export const BUFFER_STAGES = [
  "Analyzing skill profile...",
  "Building learning milestones...",
  "Curating verified courses...",
];

const REQUEST_TIMEOUT_MS = 25000;
const MEMORY_PLAN_CACHE = new Map();
const IN_FLIGHT_LOADS = new Map();
const STORAGE_PREFIX = "careerbridge_plan_cache_v2_";

export function buildContextCacheKey(candidateId, candidate, diagnosticResult, dailyStudyHours = 2) {
  const verified = [...(candidate?.verifiedSkills || [])].sort().join(",");
  const revision = [...(candidate?.needsRevisionSkills || [])].sort().join(",");
  const missing = [...(candidate?.missingSkills || [])].sort().join(",");
  const role = String(candidate?.targetRole || "").trim().toLowerCase();
  const score =
    diagnosticResult?.readinessScore ??
    candidate?.overallScore ??
    0;
  return `${candidateId}::${role}::${score}::v=${verified}::r=${revision}::m=${missing}::h=${dailyStudyHours}`;
}

function readCachedPlan(cacheKey) {
  if (MEMORY_PLAN_CACHE.has(cacheKey)) {
    return MEMORY_PLAN_CACHE.get(cacheKey);
  }
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + cacheKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.roadmap) && parsed.roadmap.length === 4) {
      MEMORY_PLAN_CACHE.set(cacheKey, parsed);
      return parsed;
    }
  } catch {
    // Ignore storage read failure
  }
  return null;
}

function writeCachedPlan(cacheKey, value) {
  MEMORY_PLAN_CACHE.set(cacheKey, value);
  try {
    localStorage.setItem(STORAGE_PREFIX + cacheKey, JSON.stringify(value));
  } catch {
    // Ignore storage quota failure
  }
}

export function normalizeRoadmapWeeks(rawWeeks) {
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
      playlists: Array.isArray(w.playlists)
        ? w.playlists
        : Array.isArray(w.recommendedPlaylists)
        ? w.recommendedPlaylists
        : [],
      tasks,
    };
  });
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

export function normalizeCourseItems(rawGroups, fallbackGaps) {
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
    }
    if (Array.isArray(group.freeCourses) && group.freeCourses.length > 0) {
      group.freeCourses.slice(0, 1).forEach((c, ci) => {
        cards.push({
          id: `free-${gi}-${ci}`,
          targetSkill: group.skill,
          provider: c.provider || c.source || "Free Course",
          title: c.title,
          channel: c.channel || c.source,
          description: `Free structured course from ${c.source || "freeCodeCamp/NPTEL"} for ${group.skill}.`,
          url: c.url,
        });
      });
    } else if (group.title && group.url) {
      cards.push(group);
    } else if ((!group.playlists || group.playlists.length === 0) && group.skill) {
      cards.push(...buildFallbackCourses([group.skill]));
    }
  });

  if (cards.length === 0) {
    return buildFallbackCourses(fallbackGaps);
  }

  const youtubeCards = cards.filter((c) =>
    String(c.provider || "").toLowerCase().includes("youtube")
  );
  const otherCards = cards.filter(
    (c) => !String(c.provider || "").toLowerCase().includes("youtube")
  );
  return [...youtubeCards, ...otherCards];
}

/**
 * Deterministic roadmap & course loader with:
 * - Immediate multi-stage loading buffer
 * - In-flight promise deduplication across rapid tab switches / double-clicks
 * - Context-hash caching across revisits
 * - AbortController timeout + guaranteed finally cleanup
 */
export function useRoadmapLoader({ enabled = true, dailyStudyHours = 2 } = {}) {
  const {
    candidateId,
    candidate,
    diagnosticResult,
    roadmap,
    courses,
    setRoadmap,
    setCourses,
  } = useCandidate();

  const [isLoading, setIsLoading] = useState(false);
  const [bufferStage, setBufferStage] = useState(0);
  const [error, setError] = useState("");
  const [cacheStatus, setCacheStatus] = useState("");

  const mountedRef = useRef(true);
  const controllerRef = useRef(null);
  const stageTimersRef = useRef([]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stageTimersRef.current.forEach(clearTimeout);
      if (controllerRef.current) {
        controllerRef.current.abort();
      }
    };
  }, []);

  const clearStageTimers = () => {
    stageTimersRef.current.forEach(clearTimeout);
    stageTimersRef.current = [];
  };

  const startStageProgression = () => {
    clearStageTimers();
    if (mountedRef.current) setBufferStage(0);
    stageTimersRef.current.push(
      setTimeout(() => {
        if (mountedRef.current) setBufferStage(1);
      }, 650),
      setTimeout(() => {
        if (mountedRef.current) setBufferStage(2);
      }, 1450)
    );
  };

  const executeLoad = useCallback(
    async ({ forceRefresh = false } = {}) => {
      if (!enabled || !candidateId) return;

      const cacheKey = buildContextCacheKey(
        candidateId,
        candidate,
        diagnosticResult,
        dailyStudyHours
      );
      const gaps = [
        ...(candidate?.needsRevisionSkills || []),
        ...(candidate?.missingSkills || []),
      ];

      // Serve cached roadmap + courses immediately when context hash matches
      if (!forceRefresh) {
        const cached = readCachedPlan(cacheKey);
        if (cached) {
          if (mountedRef.current) {
            setRoadmap(cached.roadmap);
            setCourses(cached.courses);
            setError("");
            setCacheStatus("cached-instant");
            setIsLoading(false);
          }
          return;
        }
      }

      if (mountedRef.current) {
        setError("");
        setIsLoading(true);
        startStageProgression();
      }

      let sharedEntry = !forceRefresh ? IN_FLIGHT_LOADS.get(cacheKey) : null;

      if (!sharedEntry) {
        const controller = new AbortController();
        controllerRef.current = controller;
        const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

        const promise = (async () => {
          const [rRes, cRes] = await Promise.all([
            generateRoadmap(candidateId, dailyStudyHours, {
              forceRefresh,
              signal: controller.signal,
            }),
            getRecommendedCourses(candidateId, {
              forceRefresh,
              signal: controller.signal,
            }),
          ]);

          const rawWeeks =
            rRes.data?.data?.weeks || rRes.data?.roadmap?.weeks || rRes.data?.weeks;
          const normalizedWeeks = normalizeRoadmapWeeks(rawWeeks);
          if (normalizedWeeks.length === 0) {
            throw new Error("Received an incomplete learning roadmap payload.");
          }

          const rawCourseList =
            cRes.data?.data || cRes.data?.courses || cRes.data?.playlists || [];
          const normalizedCourses = normalizeCourseItems(rawCourseList, gaps);

          const playlistCards = normalizedCourses.filter((c) =>
            String(c.provider || "").toLowerCase().includes("youtube")
          );
          const enrichedWeeks = normalizedWeeks.map((week, idx) => {
            if (Array.isArray(week.playlists) && week.playlists.length > 0) {
              return week;
            }
            const focusLower = String(week.focusSkill || "").toLowerCase();
            const skillMatched = playlistCards.filter((p) =>
              focusLower.includes(String(p.targetSkill || "").toLowerCase())
            );
            const assigned =
              skillMatched.length > 0
                ? skillMatched.slice(0, 2)
                : playlistCards.slice((idx * 1) % Math.max(1, playlistCards.length), (idx * 1) % Math.max(1, playlistCards.length) + 2);
            return {
              ...week,
              playlists: assigned.map((p) => ({
                title: p.title,
                channelTitle: p.channel,
                url: p.url,
                skill: p.targetSkill,
              })),
            };
          });

          const result = {
            roadmap: enrichedWeeks,
            courses: normalizedCourses,
            serverCached: Boolean(rRes.data?.cached && cRes.data?.cached),
          };
          writeCachedPlan(cacheKey, result);
          return result;
        })().finally(() => {
          clearTimeout(timeoutId);
          IN_FLIGHT_LOADS.delete(cacheKey);
        });

        sharedEntry = { promise, controller };
        IN_FLIGHT_LOADS.set(cacheKey, sharedEntry);
      }

      try {
        const result = await sharedEntry.promise;
        if (mountedRef.current) {
          setRoadmap(result.roadmap);
          setCourses(result.courses);
          setCacheStatus(result.serverCached ? "server-cached" : "live");
        }
      } catch (err) {
        if (err?.name === "CanceledError" || err?.code === "ERR_CANCELED") {
          // If aborted by timeout (not unmount), show clean retry state
          if (mountedRef.current) {
            setError("Request timed out while generating your learning plan. Click Retry to try again.");
          }
        } else if (err.response?.status === 403 && err.response?.data?.code === "ROADMAP_LOCKED") {
          if (mountedRef.current) {
            setError(err.response.data.message || "Pass the skill quiz to unlock your roadmap.");
          }
        } else if (mountedRef.current) {
          setError(
            err.response?.data?.message ||
              err.message ||
              "Could not generate your roadmap right now. Please try again."
          );
        }
      } finally {
        clearStageTimers();
        if (mountedRef.current) {
          setIsLoading(false);
        }
      }
    },
    [enabled, candidateId, candidate, diagnosticResult, dailyStudyHours, setRoadmap, setCourses]
  );

  useEffect(() => {
    if (!enabled || !candidateId) return;
    executeLoad({ forceRefresh: false });
  }, [enabled, candidateId, executeLoad]);

  const retry = useCallback(() => {
    executeLoad({ forceRefresh: true });
  }, [executeLoad]);

  return {
    roadmap: roadmap || [],
    courses: courses || [],
    isLoading,
    bufferStage,
    bufferLabel: BUFFER_STAGES[bufferStage] || BUFFER_STAGES[0],
    error,
    cacheStatus,
    retry,
  };
}

export default useRoadmapLoader;
