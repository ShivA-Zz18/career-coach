import axios from "axios";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");

const apiClient = axios.create({
  baseURL: API_BASE,
  timeout: 45000,
});

// Member 1 — Document Scanner & Job Portal
export const scanResumePdf = (formDataOrPayload, onUploadProgress, config = {}) =>
  apiClient.post("/api/documents/scan", formDataOrPayload, {
    onUploadProgress,
    signal: config.signal,
  });

export const getMatchedJobs = (candidateId, params = {}, config = {}) =>
  apiClient.get(`/api/jobs/match/${candidateId}`, {
    params,
    signal: config.signal,
  });

export const getAllJobs = (params = {}, config = {}) =>
  apiClient.get("/api/jobs", {
    params,
    signal: config.signal,
  });

// Member 2 — Candidate Profile
export const getCandidateReport = (candidateId, config = {}) =>
  apiClient.get(`/api/candidates/${candidateId}`, { signal: config.signal });

export const updateCandidateProfile = (candidateId, payload, config = {}) =>
  apiClient.patch(`/api/candidates/${candidateId}`, payload, {
    signal: config.signal,
  });

// Member 3 — AI Skill-Gap & 10-Q Diagnostic
export const generateDiagnosticQuiz = (candidateId, options = {}) => {
  const { regenerate = false, signal } =
    typeof options === "object" && options !== null ? options : {};
  return apiClient.post(
    "/api/diagnostic/generate",
    { candidateId, regenerate },
    { signal }
  );
};

export const evaluateDiagnosticQuiz = (payload, config = {}) =>
  apiClient.post("/api/diagnostic/evaluate", payload, {
    signal: config.signal,
  });

// Member 4 — 4-Week Roadmap & YouTube Courses
export const generateRoadmap = (
  candidateId,
  dailyStudyHours = 2,
  options = {}
) => {
  const { forceRefresh = false, signal } =
    typeof options === "object" && options !== null ? options : {};
  return apiClient.post(
    "/api/roadmap/generate",
    { candidateId, dailyStudyHours, forceRefresh },
    { signal }
  );
};

export const getRecommendedCourses = (candidateId, options = {}) => {
  const { forceRefresh = false, signal } =
    typeof options === "object" && options !== null ? options : {};
  return apiClient.get(`/api/courses/${candidateId}`, {
    params: forceRefresh ? { forceRefresh: "true" } : {},
    signal,
  });
};

// Context-Aware Student Mentor Chatbot
export const sendMentorChat = (payload, config = {}) =>
  apiClient.post("/api/chat", payload, { signal: config.signal });

export default apiClient;
