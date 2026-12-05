import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  BrainCircuit,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ChevronLeft,
  AlertTriangle,
  Sparkles,
  RotateCcw,
  Lock,
} from "lucide-react";
import { generateDiagnosticQuiz, evaluateDiagnosticQuiz } from "../services/api.js";
import { useCandidate } from "../context/CandidateContext.jsx";
import { QUIZ_PASS_THRESHOLD } from "../config/progression.js";
import CoachStepper from "../components/CoachStepper.jsx";
import SkillGapCard from "../components/SkillGapCard.jsx";

function buildPreviewQuestions(candidate) {
  const claimed = candidate?.claimedSkills || ["JavaScript", "React", "Node.js", "SQL"];
  const s1 = claimed[0] || "JavaScript";
  const s2 = claimed[1] || "React";
  const s3 = claimed[2] || "Node.js";
  const s4 = claimed[3] || "MongoDB";

  return [
    {
      id: "q1",
      pillar: "Aptitude",
      skill: "Logical Reasoning",
      question:
        "A sprint has 24 tasks. Developer A finishes 1 task in 2 hours and Developer B in 3 hours. Working together, how many hours to finish 10 tasks?",
      options: ["10 hours", "12 hours", "14 hours", "8 hours"],
      correctIndex: 1,
      explanation: "Combined rate is 1/2 + 1/3 = 5/6 tasks/hr, so 10 / (5/6) = 12 hours.",
    },
    {
      id: "q2",
      pillar: "Aptitude",
      skill: "Quantitative Analysis",
      question:
        "If API latency drops from 250ms to 150ms after caching, what is the percentage reduction in latency?",
      options: ["35%", "40%", "45%", "60%"],
      correctIndex: 1,
      explanation: "(250 - 150) / 250 = 100 / 250 = 40%.",
    },
    {
      id: "q3",
      pillar: "Aptitude",
      skill: "Data Interpretation",
      question:
        "Out of 200 candidates, 70% pass screening and 25% of those pass the final round. How many receive offers?",
      options: ["25", "35", "40", "45"],
      correctIndex: 1,
      explanation: "200 * 0.70 = 140; 140 * 0.25 = 35 offers.",
    },
    {
      id: "q4",
      pillar: "Problem-Solving",
      skill: "Algorithms & Complexity",
      question:
        "What is the time complexity of searching for a target value in a balanced Binary Search Tree of n nodes?",
      options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
      correctIndex: 1,
      explanation: "Each comparison cuts the remaining balanced subtree in half: O(log n).",
    },
    {
      id: "q5",
      pillar: "Problem-Solving",
      skill: "Code Output",
      question:
        "What does `console.log([1, 2, 3].filter(x => x > 1).map(x => x * 2))` output in JavaScript?",
      options: ["[2, 4, 6]", "[4, 6]", "[2, 3]", "[1, 4, 6]"],
      correctIndex: 1,
      explanation: "filter keeps [2, 3], then map doubles each element -> [4, 6].",
    },
    {
      id: "q6",
      pillar: "Problem-Solving",
      skill: "Debugging",
      question:
        "Which HTTP status code best represents a client sending an invalid MongoDB ObjectId format?",
      options: ["200 OK", "400 Bad Request", "404 Not Found", "503 Service Unavailable"],
      correctIndex: 1,
      explanation: "400 Bad Request indicates malformed client request syntax.",
    },
    {
      id: "q7",
      pillar: "Resume-Tech",
      skill: s1,
      question: `Regarding ${s1} on your resume: which statement best describes clean asynchronous error handling in modern applications?`,
      options: [
        "Ignoring rejected promises silently",
        "Wrapping await calls in try/catch and forwarding errors cleanly",
        "Using synchronous blocking sleep loops",
        "Returning HTTP 200 for all exceptions",
      ],
      correctIndex: 1,
      explanation: "try/catch with structured error forwarding prevents unhandled rejections.",
    },
    {
      id: "q8",
      pillar: "Resume-Tech",
      skill: s2,
      question: `In ${s2}, why should derived state be computed during render instead of duplicated in redundant state variables?`,
      options: [
        "To avoid stale state and unnecessary re-renders",
        "Because JavaScript cannot store arrays",
        "To bypass browser CORS rules",
        "Because components cannot receive props",
      ],
      correctIndex: 0,
      explanation: "Derived render values stay synchronized with source props/state without extra renders.",
    },
    {
      id: "q9",
      pillar: "Resume-Tech",
      skill: s3,
      question: `When building APIs with ${s3}, why do we separate route handlers, middleware, and service modules?`,
      options: [
        "Separation of concerns improves testability and maintainability",
        "Express rejects files over 50 lines",
        "MongoDB requires routes to be alphabetical",
        "It disables JSON parsing",
      ],
      correctIndex: 0,
      explanation: "Modular layers isolate validation, HTTP routing, and business logic cleanly.",
    },
    {
      id: "q10",
      pillar: "Resume-Tech",
      skill: s4,
      question: `In ${s4} / database operations, what is the primary benefit of indexing frequently queried fields?`,
      options: [
        "Faster query lookups without scanning every document",
        "Eliminates the need for schema design",
        "Automatically encrypts user passwords",
        "Compresses uploaded PDF files",
      ],
      correctIndex: 0,
      explanation: "Indexes locate matching rows directly instead of scanning the entire collection.",
    },
  ];
}

export default function DiagnosticQuizPage() {
  const navigate = useNavigate();
  const {
    candidateId,
    candidate,
    setActiveCandidate,
    diagnosticResult,
    setDiagnosticResult,
    clearDiagnosticForRetake,
  } = useCandidate();

  const [questions, setQuestions] = useState([]);
  const [assessmentId, setAssessmentId] = useState("");
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [isPreviewMode, setIsPreviewMode] = useState(false);

  const loadQuiz = useCallback(
    async ({ regenerate = false } = {}) => {
      if (!candidateId) return;
      setLoading(true);
      setSubmitError("");
      try {
        const res = await generateDiagnosticQuiz(candidateId, { regenerate });
        const qList = res.data?.questions || res.data?.assessment?.questions || [];
        if (Array.isArray(qList) && qList.length > 0) {
          setQuestions(qList);
          setAssessmentId(res.data?.assessmentId || "");
          setCurrentIdx(0);
          setAnswers({});
          setIsPreviewMode(false);
          return;
        }
        throw new Error("Empty quiz payload");
      } catch {
        setQuestions(buildPreviewQuestions(candidate));
        setCurrentIdx(0);
        setAnswers({});
        setIsPreviewMode(true);
      } finally {
        setLoading(false);
      }
    },
    [candidateId, candidate]
  );

  useEffect(() => {
    if (!candidateId || questions.length > 0 || diagnosticResult) return;
    loadQuiz({ regenerate: false });
  }, [candidateId, questions.length, diagnosticResult, loadQuiz]);

  const handleSelectOption = (questionId, optionIdx) => {
    setSubmitError("");
    setAnswers((prev) => ({ ...prev, [questionId]: optionIdx }));
  };

  const handleRetakeQuiz = async () => {
    clearDiagnosticForRetake();
    await loadQuiz({ regenerate: true });
  };

  const handleSubmitQuiz = async () => {
    const unanswered = questions.filter((q) => answers[q.id || q._id] === undefined);
    if (unanswered.length > 0) {
      setSubmitError(
        `Please answer all ${questions.length} questions before submitting (${unanswered.length} remaining).`
      );
      return;
    }

    setSubmitting(true);
    setSubmitError("");
    try {
      const formattedAnswers = questions.map((q) => ({
        questionId: q.id || q._id,
        selectedOption: answers[q.id || q._id],
        selectedIndex: answers[q.id || q._id],
      }));

      if (!isPreviewMode) {
        const res = await evaluateDiagnosticQuiz({
          candidateId,
          assessmentId: assessmentId || undefined,
          answers: formattedAnswers,
        });
        const evalData = res.data?.result || res.data;
        setDiagnosticResult(evalData);
        if (res.data?.candidate) {
          setActiveCandidate(res.data.candidate);
        }
        return;
      }
    } catch (err) {
      if (!isPreviewMode) {
        setSubmitError(
          err.response?.data?.message || err.response?.data?.error || "Failed to evaluate assessment."
        );
        setSubmitting(false);
        return;
      }
    } finally {
      setSubmitting(false);
    }

    // Local fallback grading
    const pillarTotals = { Aptitude: [0, 0], "Problem-Solving": [0, 0], "Resume-Tech": [0, 0] };
    const passedSkills = [];
    const failedSkills = [];
    let totalCorrect = 0;

    const questionReview = questions.map((q) => {
      const qId = q.id || q._id;
      const selectedOption = answers[qId];
      const isCorrect = selectedOption === q.correctIndex;
      if (isCorrect) totalCorrect += 1;

      const bucket = pillarTotals[q.pillar] || pillarTotals["Resume-Tech"];
      bucket[1] += 1;
      if (isCorrect) {
        bucket[0] += 1;
        if (q.pillar === "Resume-Tech" && q.skill) passedSkills.push(q.skill);
      } else if (q.pillar === "Resume-Tech" && q.skill) {
        failedSkills.push(q.skill);
      }

      return {
        questionId: qId,
        questionText: q.question,
        category: q.pillar,
        skill: q.skill,
        options: q.options,
        selectedOption,
        correctAnswer: q.correctIndex,
        isCorrect,
        explanation: q.explanation || "",
      };
    });

    const pct = ([correct, total]) => (total > 0 ? Math.round((correct / total) * 100) : 0);
    const pillarScores = {
      aptitude: pct(pillarTotals.Aptitude),
      problemSolving: pct(pillarTotals["Problem-Solving"]),
      resumeTech: pct(pillarTotals["Resume-Tech"]),
    };
    const readinessScore = Math.round((totalCorrect / Math.max(1, questions.length)) * 100);
    const quizPassed = readinessScore >= QUIZ_PASS_THRESHOLD;

    const existingMissing =
      candidate?.missingSkills || candidate?.requiredSkillsAnalysis?.missingSkills || [];
    const verifiedSkills = [...new Set(passedSkills)];
    const needsRevisionSkills = [...new Set(failedSkills)];

    setDiagnosticResult({
      readinessScore,
      overallScore: readinessScore,
      quizPassed,
      passThreshold: QUIZ_PASS_THRESHOLD,
      progressionState: quizPassed ? "QUIZ_PASSED" : "RESUME_ANALYZED",
      pillarScores,
      verifiedSkills,
      needsRevisionSkills,
      missingSkills: existingMissing,
      questionReview,
      preview: true,
    });

    if (candidate) {
      setActiveCandidate({
        ...candidate,
        overallScore: readinessScore,
        quizPassed,
        progressionState: quizPassed ? "QUIZ_PASSED" : "RESUME_ANALYZED",
        verifiedSkills,
        needsRevisionSkills,
        missingSkills: existingMissing,
      });
    }
  };

  if (!candidateId) {
    return (
      <div className="page-container max-w-4xl">
        <CoachStepper activeStep={3} hasCandidate={false} hasDiagnostic={false} />
        <div className="aurora-card grain-card p-10 text-center">
          <BrainCircuit size={40} className="text-neon-cyan mx-auto mb-4" />
          <h2 className="text-2xl font-extrabold font-display text-white mb-2">
            Complete Step 1 &amp; 2 First
          </h2>
          <p className="text-white/60 text-sm mb-6">
            Upload your resume or paste resume text so we can analyze your skills, show what your target job requires, and generate your 10 resume-based questions.
          </p>
          <button onClick={() => navigate("/")} className="btn-primary">
            Back to Step 1: Upload Resume <ArrowRight size={16} />
          </button>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentIdx];
  const answeredCount = Object.keys(answers).length;
  const progressPct =
    questions.length > 0 ? Math.round(((currentIdx + 1) / questions.length) * 100) : 0;

  const threshold = diagnosticResult?.passThreshold || QUIZ_PASS_THRESHOLD;
  const scoreValue =
    diagnosticResult?.readinessScore ??
    diagnosticResult?.overallScore ??
    diagnosticResult?.scores?.percentage ??
    0;
  const hasPassed =
    typeof diagnosticResult?.quizPassed === "boolean"
      ? diagnosticResult.quizPassed
      : scoreValue >= threshold;
  const reviewItems = Array.isArray(diagnosticResult?.questionReview)
    ? diagnosticResult.questionReview
    : [];

  return (
    <div className="page-container max-w-5xl">
      <div className="mb-6">
        <div className="inline-flex items-center gap-2 bg-purple-500/10 border border-purple-400/25 text-purple-300 text-[11px] font-black tracking-[0.2em] uppercase px-4 py-1.5 rounded-full mb-4">
          <Sparkles size={13} className="text-neon-cyan" />
          Step 3 · 10-Question Resume-Based Assessment (Pass &ge; {QUIZ_PASS_THRESHOLD}%)
        </div>
        <h1 className="text-2xl md:text-4xl font-extrabold font-display text-gradient-cyber">
          Skill Verification Diagnostic
        </h1>
        <p className="text-white/55 text-sm mt-1">
          Tailored to {candidate?.name || "your"} resume for{" "}
          <strong className="text-white">{candidate?.targetRole}</strong>
        </p>
      </div>

      <CoachStepper
        activeStep={3}
        hasCandidate={Boolean(candidate)}
        hasDiagnostic={Boolean(diagnosticResult)}
      />

      {isPreviewMode && !diagnosticResult && (
        <div className="mb-6 p-4 rounded-xl bg-[#ffaa00]/10 border border-[#ffaa00]/25 flex items-center gap-3 text-xs md:text-sm text-[#ffaa00]">
          <AlertTriangle size={16} className="shrink-0" />
          <span>
            Running in local preview mode (<code>/api/diagnostic</code> backend unavailable — ensure Express + MongoDB server is running on port 5000). Your quiz results will still carry forward.
          </span>
        </div>
      )}

      {submitError && (
        <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/25 text-xs md:text-sm text-red-300">
          {submitError}
        </div>
      )}

      {loading && (
        <div className="aurora-card p-12 text-center">
          <div className="w-12 h-12 rounded-full border-2 border-neon-cyan border-t-transparent animate-spin mx-auto mb-4" />
          <p className="text-neon-cyan font-semibold">
            Generating 10 questions tailored to your resume...
          </p>
        </div>
      )}

      {!loading && !diagnosticResult && currentQuestion && (
        <motion.div
          key={currentIdx}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3 }}
          className="aurora-card grain-card p-6 md:p-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-neon-cyan/10 border border-neon-cyan/25 text-neon-cyan">
              {currentQuestion.pillar} · {currentQuestion.skill}
            </span>
            <span className="text-xs font-bold text-white/55">
              Question {currentIdx + 1} of {questions.length} ({answeredCount} answered)
            </span>
          </div>

          <div className="progress-bar mb-6">
            <div
              className="progress-fill transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <h3 className="text-lg md:text-xl font-bold text-white leading-relaxed mb-6">
            {currentQuestion.question}
          </h3>

          <div className="space-y-3 mb-8">
            {(currentQuestion.options || []).map((opt, oi) => {
              const qId = currentQuestion.id || currentQuestion._id;
              const selected = answers[qId] === oi;
              return (
                <motion.button
                  type="button"
                  key={oi}
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                  onClick={() => handleSelectOption(qId, oi)}
                  className={`w-full text-left p-4 rounded-xl border transition-all flex items-center gap-3 ${
                    selected
                      ? "bg-neon-cyan/15 border-neon-cyan text-white shadow-[0_0_20px_hsl(186_100%_50%/0.2)]"
                      : "glass-subtle border-white/10 text-white/75 hover:border-neon-cyan/35 hover:text-white"
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black border shrink-0 ${
                      selected
                        ? "bg-neon-cyan text-background border-neon-cyan"
                        : "bg-white/5 border-white/15 text-white/60"
                    }`}
                  >
                    {String.fromCharCode(65 + oi)}
                  </span>
                  <span className="text-sm md:text-base font-medium">{opt}</span>
                </motion.button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="btn-secondary"
            >
              <ChevronLeft size={16} /> Previous
            </button>

            {currentIdx < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                className="btn-primary"
              >
                Next Question <ArrowRight size={16} />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitQuiz}
                className="btn-primary"
              >
                <CheckCircle2 size={16} />
                {submitting ? "Evaluating..." : "Complete & View Results"}
              </button>
            )}
          </div>
        </motion.div>
      )}

      <AnimatePresence>
        {diagnosticResult && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            {/* Pass / Fail Gate Banner */}
            <div
              className={`aurora-card grain-card p-6 border ${
                hasPassed
                  ? "border-[#39ff14]/35 bg-[#39ff14]/[0.05]"
                  : "border-[#ffaa00]/35 bg-[#ffaa00]/[0.05]"
              }`}
              data-testid="quiz-gate-banner"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border ${
                      hasPassed
                        ? "bg-[#39ff14]/15 border-[#39ff14]/35 text-[#39ff14]"
                        : "bg-[#ffaa00]/15 border-[#ffaa00]/35 text-[#ffaa00]"
                    }`}
                  >
                    {hasPassed ? <CheckCircle2 size={22} /> : <Lock size={22} />}
                  </div>
                  <div>
                    <p
                      className={`text-xs font-black uppercase tracking-widest mb-1 ${
                        hasPassed ? "text-[#39ff14]" : "text-[#ffaa00]"
                      }`}
                    >
                      {hasPassed
                        ? `Diagnostic Passed (${scoreValue}% >= ${threshold}%) — Roadmap Unlocked`
                        : `Threshold Not Met (${scoreValue}% < ${threshold}%) — Roadmap Remains Locked`}
                    </p>
                    <p className="text-sm text-white/75">
                      {hasPassed
                        ? "You validated core skills and unlocked your personalized 4-week roadmap and YouTube courses."
                        : "Review the explanations for missed questions below, then retake the quiz to score 60%+ and unlock your roadmap."}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleRetakeQuiz}
                    className="btn-secondary"
                  >
                    <RotateCcw size={15} />
                    <span>Retake Quiz</span>
                  </button>
                  {hasPassed && (
                    <button
                      onClick={() => navigate("/dashboard")}
                      className="btn-primary"
                    >
                      <span>Open Roadmap &amp; Courses</span>
                      <ArrowRight size={16} />
                    </button>
                  )}
                </div>
              </div>
            </div>

            <SkillGapCard
              verifiedSkills={diagnosticResult.verifiedSkills || candidate?.verifiedSkills || []}
              needsRevisionSkills={
                diagnosticResult.needsRevisionSkills || candidate?.needsRevisionSkills || []
              }
              missingSkills={diagnosticResult.missingSkills || candidate?.missingSkills || []}
              claimedSkills={candidate?.claimedSkills || []}
              pillarScores={diagnosticResult.pillarScores}
            />

            {/* Answer Breakdown & Explanations */}
            {reviewItems.length > 0 && (
              <div className="aurora-card grain-card p-6 md:p-8 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.2em] text-neon-cyan font-bold mb-1">
                      Instant Score Breakdown &amp; Explanations
                    </p>
                    <h3 className="text-xl font-extrabold font-display text-white">
                      Question-by-Question Review ({reviewItems.filter((q) => q.isCorrect).length} /{" "}
                      {reviewItems.length} Correct)
                    </h3>
                  </div>
                </div>

                <div className="space-y-3">
                  {reviewItems.map((item, idx) => (
                    <div
                      key={item.questionId || idx}
                      className={`p-4 rounded-xl border ${
                        item.isCorrect
                          ? "bg-[#39ff14]/[0.04] border-[#39ff14]/20"
                          : "bg-red-500/[0.06] border-red-400/25"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-white/60">
                          Q{idx + 1} · {item.category} · {item.skill}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-black ${
                            item.isCorrect ? "text-[#39ff14]" : "text-red-300"
                          }`}
                        >
                          {item.isCorrect ? (
                            <>
                              <CheckCircle2 size={13} /> Correct
                            </>
                          ) : (
                            <>
                              <XCircle size={13} /> Incorrect
                            </>
                          )}
                        </span>
                      </div>

                      <p className="text-sm font-semibold text-white mb-2">{item.questionText}</p>

                      <div className="text-xs space-y-1 text-white/75">
                        <p>
                          Your Answer:{" "}
                          <strong className={item.isCorrect ? "text-[#39ff14]" : "text-red-300"}>
                            {item.options?.[item.selectedOption] ?? "N/A"}
                          </strong>
                        </p>
                        {!item.isCorrect && (
                          <p>
                            Correct Answer:{" "}
                            <strong className="text-[#39ff14]">
                              {item.options?.[item.correctAnswer] ?? "N/A"}
                            </strong>
                          </p>
                        )}
                        {item.explanation && (
                          <p className="text-white/65 pt-1 border-t border-white/5 mt-2">
                            <strong className="text-neon-cyan">Explanation:</strong>{" "}
                            {item.explanation}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
