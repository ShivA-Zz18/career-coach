import { useCandidate } from "../context/CandidateContext.jsx";
import { QUIZ_PASS_THRESHOLD } from "../config/progression.js";

/**
 * Provides the deterministic progression state machine (`LOCKED` -> `RESUME_ANALYZED` -> `QUIZ_PASSED`)
 * backed by CandidateContext and localStorage persistence.
 */
export function useProgressionStore() {
  const { candidateId, candidate, diagnosticResult, progression } = useCandidate();

  const currentScore = progression?.latestScore;
  const threshold = progression?.passThreshold || QUIZ_PASS_THRESHOLD;

  let lockReason = "";
  if (!candidateId || !progression?.resumeAnalyzed) {
    lockReason = "Upload or paste your resume in Step 1 first to analyze your skills.";
  } else if (!progression?.quizPassed) {
    if (progression?.hasAttemptedQuiz && typeof currentScore === "number") {
      lockReason = `Your latest quiz score is ${currentScore}%. Achieve at least ${threshold}% to unlock your personalized roadmap and courses.`;
    } else {
      lockReason = `Complete and pass the 10-question diagnostic quiz (${threshold}%+ required) to unlock your personalized roadmap and courses.`;
    }
  }

  return {
    candidateId,
    candidate,
    diagnosticResult,
    ...progression,
    lockReason,
  };
}

export default useProgressionStore;
