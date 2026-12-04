import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { getCandidateReport } from "../services/api.js";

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
    localStorage.setItem(STORAGE_COMPLETED_TASKS, JSON.stringify(completedTasks));
  }, [completedTasks]);

  const setActiveCandidate = useCallback((candidateObj) => {
    if (!candidateObj) return;
    const id = candidateObj._id || candidateObj.candidateId || "";
    if (id) setCandidateId(id);
    setCandidate(candidateObj);
  }, []);

  const refreshCandidate = useCallback(async (id = candidateId) => {
    if (!id) return null;
    try {
      const res = await getCandidateReport(id);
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
        return merged;
      }
      const data = res.data?.candidate || payload;
      if (data && typeof data === "object") {
        setCandidate(data);
        return data;
      }
    } catch {
      // Endpoint unavailable; keep snapshot.
    }
    return null;
  }, [candidateId, candidate]);

  const toggleTaskComplete = useCallback((taskKey) => {
    setCompletedTasks((prev) =>
      prev.includes(taskKey) ? prev.filter((k) => k !== taskKey) : [...prev, taskKey]
    );
  }, []);

  const resetSession = useCallback(() => {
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
  }, []);

  return (
    <CandidateContext.Provider
      value={{
        candidateId,
        candidate,
        diagnosticResult,
        roadmap,
        courses,
        completedTasks,
        setCandidateId,
        setCandidate,
        setActiveCandidate,
        setDiagnosticResult,
        setRoadmap,
        setCourses,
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
