import axios from "axios";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "";

const apiClient = axios.create({
  baseURL: API_BASE,
  timeout: 45000,
});

// Member 1 — Document Scanner & Job Portal
export const scanResumePdf = (formData, onUploadProgress) =>
  apiClient.post("/api/documents/scan", formData, {
    onUploadProgress,
  });

export const getMatchedJobs = (candidateId, params = {}) =>
  apiClient.get(`/api/jobs/match/${candidateId}`, { params });

export const getAllJobs = (params = {}) =>
  apiClient.get("/api/jobs", { params });

export const checkApiHealth = () => apiClient.get("/api/health");

// Member 2 — Candidate Profile
export const getCandidateReport = (candidateId) =>
  apiClient.get(`/api/candidates/${candidateId}`);

export const updateCandidateProfile = (candidateId, payload) =>
  apiClient.patch(`/api/candidates/${candidateId}`, payload);

// Member 3 — AI Skill-Gap & 10-Q Diagnostic
export const generateDiagnosticQuiz = (candidateId) =>
  apiClient.post("/api/diagnostic/generate", { candidateId });

export const evaluateDiagnosticQuiz = (payload) =>
  apiClient.post("/api/diagnostic/evaluate", payload);

// Member 4 — 4-Week Roadmap & YouTube Courses
export const generateRoadmap = (candidateId, dailyStudyHours = 2) =>
  apiClient.post("/api/roadmap/generate", { candidateId, dailyStudyHours });

export const getRecommendedCourses = async (candidateId) => {
  try {
    return await apiClient.get(`/api/courses/${candidateId}`);
  } catch (err) {
    if (err.response?.status === 404) {
      return apiClient.get(`/api/roadmap/courses/${candidateId}`);
    }
    throw err;
  }
};

export default apiClient;
