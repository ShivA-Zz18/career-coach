import { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import { getCandidateReport } from "../services/api.js";
import {
  deriveProgression,
  savePersistedProgression,
  clearPersistedProgression,
} from "../config/progression.js";

const CandidateContext = createContext(null);

const STORAGE_CANDIDATE_ID = "careerbridge_candidate_id";
const STORAGE_CANDIDATE_SNAPSHOT = "careerbridge_candidate_snapshot";
const STORAGE_DIAGNOSTIC_RESULT = "careerbridge_diagnostic_result";
const STORAGE_COMPLETED_TASKS = "careerbridge_completed_tasks";

export function CandidateProvider({ children }) {
  const [candidateId, setCandidateId] = useState(
    () => localStorage.getItem(STORAGE_CANDIDATE_ID) || ""
  );
  const [candidate, setCandidate] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CANDIDATE_SNAPSHOT);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [diagnosticResult, setDiagnosticResult] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_DIAGNOSTIC_RESULT);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [roadmap, setRoadmap] = useState(null);
  const [courses, setCourses] = useState([]);
  const [completedTasks, setCompletedTasks] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_COMPLETED_TASKS);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const progression = useMemo(
    () => deriveProgression({ candidateId, candidate, diagnosticResult }),
    [candidateId, candidate, diagnosticResult]
  );

  useEffect(() => {
    if (candidateId) {
      localStorage.setItem(STORAGE_CANDIDATE_ID, candidateId);
    } else {
      localStorage.removeItem(STORAGE_CANDIDATE_ID);
    }
  }, [candidateId]);

  useEffect(() => {
    if (candidate) {
      localStorage.setItem(STORAGE_CANDIDATE_SNAPSHOT, JSON.stringify(candidate));
    } else {
      localStorage.removeItem(STORAGE_CANDIDATE_SNAPSHOT);
    }
  }, [candidate]);

  useEffect(() => {
    if (diagnosticResult) {
      localStorage.setItem(STORAGE_DIAGNOSTIC_RESULT, JSON.stringify(diagnosticResult));
    } else {
      localStorage.removeItem(STORAGE_DIAGNOSTIC_RESULT);
    }
  }, [diagnosticResult]);

  useEffect(() => {
    if (candidateId && candidate) {
      savePersistedProgression(candidateId, progression);
    }
  }, [candidateId, candidate, progression]);

  useEffect(() => {
    localStorage.setItem(STORAGE_COMPLETED_TASKS, JSON.stringify(completedTasks));
  }, [completedTasks]);

  const setActiveCandidate = useCallback((candidateObj) => {
    if (!candidateObj) return;
    const id = candidateObj._id || candidateObj.candidateId || "";
    if (id) setCandidateId(id);
    setCandidate(candidateObj);
  }, []);

  const refreshCandidate = useCallback(
    async (id = candidateId, config = {}) => {
      if (!id) return null;
      try {
        const res = await getCandidateReport(id, config);
        const payload = res.data?.data || res.data;
        if (payload?.candidate && payload?.skills) {
          const merged = {
            ...candidate,
            ...payload.candidate,
            _id: payload.candidate.id || payload.candidate._id || id,
            ...payload.skills,
            roadmap: payload.roadmap || [],
            courses: payload.courses || [],
          };
          setCandidate(merged);

          if (payload.quiz?.status === "evaluated") {
            setDiagnosticResult((prev) => ({
              ...prev,
              readinessScore: payload.quiz.readinessScore,
              overallScore: payload.quiz.overallScore,
              quizPassed: payload.quiz.quizPassed,
              passThreshold: payload.quiz.passThreshold,
              pillarScores: payload.quiz.pillarScores,
              verifiedSkills: payload.skills.verifiedSkills,
              needsRevisionSkills: payload.skills.needsRevisionSkills,
              missingSkills: payload.skills.missingSkills,
              questionReview: payload.quiz.questionReview || prev?.questionReview || [],
            }));
          }
          return merged;
        }
        const data = res.data?.candidate || payload;
        if (data && typeof data === "object") {
          setCandidate(data);
          return data;
        }
      } catch {
        // Endpoint unavailable or aborted; keep snapshot.
      }
      return null;
    },
    [candidateId, candidate]
  );

  // Sync DB progression state on initial load if candidateId exists
  useEffect(() => {
    if (!candidateId) return;
    const controller = new AbortController();
    refreshCandidate(candidateId, { signal: controller.signal });
    return () => controller.abort();
  }, [candidateId]); // eslint-disable-line react-hooks/exhaustive-deps

  const clearDiagnosticForRetake = useCallback(() => {
    setDiagnosticResult(null);
    localStorage.removeItem(STORAGE_DIAGNOSTIC_RESULT);
    setRoadmap(null);
    setCourses([]);
    if (candidate) {
      const updated = {
        ...candidate,
        quizPassed: false,
        progressionState: "RESUME_ANALYZED",
      };
      setCandidate(updated);
    }
  }, [candidate]);

  const toggleTaskComplete = useCallback((taskKey) => {
    setCompletedTasks((prev) =>
      prev.includes(taskKey) ? prev.filter((k) => k !== taskKey) : [...prev, taskKey]
    );
  }, []);

  const resetSession = useCallback(() => {
    if (candidateId) clearPersistedProgression(candidateId);
    setCandidateId("");
    setCandidate(null);
    setDiagnosticResult(null);
    setRoadmap(null);
    setCourses([]);
    setCompletedTasks([]);
    localStorage.removeItem(STORAGE_CANDIDATE_ID);
    localStorage.removeItem(STORAGE_CANDIDATE_SNAPSHOT);
    localStorage.removeItem(STORAGE_DIAGNOSTIC_RESULT);
    localStorage.removeItem(STORAGE_COMPLETED_TASKS);
  }, [candidateId]);

  return (
    <CandidateContext.Provider
      value={{
        candidateId,
        candidate,
        diagnosticResult,
        progression,
        roadmap,
        courses,
        completedTasks,
        setCandidateId,
        setCandidate,
        setActiveCandidate,
        setDiagnosticResult,
        setRoadmap,
        setCourses,
        clearDiagnosticForRetake,
        toggleTaskComplete,
        refreshCandidate,
        resetSession,
      }}
    >
      {children}
    </CandidateContext.Provider>
  );
}

export function useCandidate() {
  const ctx = useContext(CandidateContext);
  if (!ctx) {
    throw new Error("useCandidate must be used inside CandidateProvider");
  }
  return ctx;
}
