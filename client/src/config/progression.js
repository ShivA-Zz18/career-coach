export const QUIZ_PASS_THRESHOLD =
  Number(import.meta.env.VITE_QUIZ_PASS_THRESHOLD) || 60;

export const CAREER_DOMAINS = [
  "Web Development",
  "AI/ML",
  "Data Science",
  "Cybersecurity",
  "Cloud",
  "Software Engineering",
];

export const PROGRESSION_STATES = Object.freeze({
  LOCKED: "LOCKED",
  RESUME_ANALYZED: "RESUME_ANALYZED",
  QUIZ_PASSED: "QUIZ_PASSED",
  ROADMAP_UNLOCKED: "QUIZ_PASSED",
});

const storageKey = (candidateId) =>
  `careerbridge_progression_${candidateId || "guest"}`;

export function readPersistedProgression(candidateId) {
  if (!candidateId) return null;
  try {
    const raw = localStorage.getItem(storageKey(candidateId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function savePersistedProgression(candidateId, snapshot) {
  if (!candidateId || !snapshot) return;
  try {
    localStorage.setItem(storageKey(candidateId), JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearPersistedProgression(candidateId) {
  if (!candidateId) return;
  try {
    localStorage.removeItem(storageKey(candidateId));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Computes deterministic progression flags from candidate DB snapshot, active diagnostic result,
 * and persisted localStorage fallback.
 */
export function deriveProgression({ candidateId, candidate, diagnosticResult }) {
  if (!candidateId || !candidate) {
    return {
      state: PROGRESSION_STATES.LOCKED,
      resumeAnalyzed: false,
      quizPassed: false,
      roadmapUnlocked: false,
      hasAttemptedQuiz: false,
      latestScore: null,
      passThreshold: QUIZ_PASS_THRESHOLD,
    };
  }

  const persisted = readPersistedProgression(candidateId);

  const resumeAnalyzed = Boolean(
    candidate.resumeAnalyzed === true ||
      candidate._id ||
      candidate.candidateId ||
      (candidate.claimedSkills || []).length > 0 ||
      persisted?.resumeAnalyzed
  );

  const rawScore =
    diagnosticResult?.readinessScore ??
    diagnosticResult?.overallScore ??
    diagnosticResult?.scores?.percentage ??
    (typeof candidate.overallScore === "number" ? candidate.overallScore : null) ??
    (typeof persisted?.latestScore === "number" ? persisted.latestScore : null);

  const hasVerifiedSignals =
    (diagnosticResult?.verifiedSkills || []).length > 0 ||
    (diagnosticResult?.needsRevisionSkills || []).length > 0 ||
    (candidate.verifiedSkills || []).length > 0 ||
    (candidate.needsRevisionSkills || []).length > 0 ||
    candidate.progressionState === PROGRESSION_STATES.QUIZ_PASSED ||
    Boolean(diagnosticResult);

  const hasAttemptedQuiz = Boolean(
    diagnosticResult ||
      typeof candidate.quizPassed === "boolean" ||
      typeof persisted?.quizPassed === "boolean" ||
      hasVerifiedSignals
  );

  // Explicit false takes strict precedence so failing a retake re-locks immediately
  let quizPassed = false;
  if (typeof diagnosticResult?.quizPassed === "boolean") {
    quizPassed = diagnosticResult.quizPassed;
  } else if (diagnosticResult && typeof rawScore === "number") {
    quizPassed = rawScore >= QUIZ_PASS_THRESHOLD;
  } else if (typeof candidate.quizPassed === "boolean") {
    quizPassed = candidate.quizPassed;
  } else if (candidate.progressionState === PROGRESSION_STATES.QUIZ_PASSED) {
    quizPassed = true;
  } else if (typeof persisted?.quizPassed === "boolean") {
    quizPassed = persisted.quizPassed;
  } else if (hasVerifiedSignals && typeof rawScore === "number") {
    quizPassed = rawScore >= QUIZ_PASS_THRESHOLD;
  }

  const roadmapUnlocked = Boolean(resumeAnalyzed && quizPassed);
  const state = roadmapUnlocked
    ? PROGRESSION_STATES.QUIZ_PASSED
    : resumeAnalyzed
    ? PROGRESSION_STATES.RESUME_ANALYZED
    : PROGRESSION_STATES.LOCKED;

  return {
    state,
    resumeAnalyzed,
    quizPassed,
    roadmapUnlocked,
    hasAttemptedQuiz,
    latestScore: typeof rawScore === "number" ? rawScore : null,
    passThreshold:
      diagnosticResult?.passThreshold ||
      persisted?.passThreshold ||
      QUIZ_PASS_THRESHOLD,
  };
}
