'use strict';

const Candidate = require('../models/Candidate');
const Assessment = require('../models/Assessment');
const {
  QUIZ_PASS_THRESHOLD,
  PROGRESSION_STATES,
} = require('../config/constants');
const { CURATED_JOBS } = require('../seed/jobsSeed');
const { analyzeRequiredSkillsForRole } = require('./pdfScannerService');
const { generateGeminiJson } = require('./geminiClient');

const DOMAIN_SKILLS = {
  'Web Development': ['HTML', 'CSS', 'JavaScript', 'React', 'Node.js', 'Express.js', 'MongoDB', 'REST APIs'],
  'Software Development': ['JavaScript', 'React', 'Node.js', 'Express.js', 'MongoDB', 'Git'],
  'Software Engineering': ['Java', 'Python', 'SQL', 'Data Structures & Algorithms', 'Git', 'REST APIs'],
  'AI/ML': ['Python', 'Machine Learning', 'Deep Learning', 'TensorFlow', 'PyTorch', 'Pandas'],
  'Data Science': ['Python', 'SQL', 'Pandas', 'NumPy', 'Power BI', 'Tableau'],
  Cybersecurity: ['Cybersecurity', 'Network Security', 'Linux', 'Penetration Testing', 'SIEM'],
  Cloud: ['AWS', 'Docker', 'Kubernetes', 'Linux', 'CI/CD', 'Terraform'],
};

function createHttpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function formatQuestionForClient(questionDoc, index) {
  return {
    id: String(questionDoc._id),
    _id: String(questionDoc._id),
    questionId: index + 1,
    questionText: questionDoc.questionText,
    question: questionDoc.questionText,
    category: questionDoc.category,
    pillar: questionDoc.category,
    skill: questionDoc.skill || '',
    options: Array.isArray(questionDoc.options) ? questionDoc.options : [],
  };
}

/**
 * Deterministic 10-question fallback bank (3 aptitude, 3 problemSolving, 4 resumeTech)
 * tailored to the candidate's claimedSkills when GEMINI_API_KEY is unconfigured or unavailable.
 */
function buildFallbackDiagnosticPayload(candidate, domain, claimedSkills) {
  const expectedSkills = DOMAIN_SKILLS[domain] || DOMAIN_SKILLS['Web Development'];
  const roleAnalysis = analyzeRequiredSkillsForRole(
    claimedSkills,
    candidate.targetRole || domain,
    domain,
    CURATED_JOBS
  );
  const missingSkills =
    roleAnalysis.missingSkills.length > 0
      ? roleAnalysis.missingSkills
      : expectedSkills.filter((s) => !claimedSkills.includes(s.toLowerCase()));

  const s = (idx, fallback) => claimedSkills[idx] || fallback;
  const techSkills = [
    s(0, 'javascript'),
    s(1, s(0, 'react')),
    s(2, s(0, 'node.js')),
    s(3, s(1, 'mongodb')),
  ];

  const questions = [
    {
      questionText:
        'A team of 2 developers solves 24 sprint tickets. Dev A completes 1 ticket every 2 hours and Dev B completes 1 ticket every 3 hours. Working together, how many hours will 10 tickets take?',
      category: 'aptitude',
      skill: 'logical reasoning',
      options: ['10 hours', '12 hours', '14 hours', '8 hours'],
      correctAnswer: 1,
      explanation: 'Combined rate is 1/2 + 1/3 = 5/6 tickets/hour, so 10 / (5/6) = 12 hours.',
    },
    {
      questionText:
        'After adding Redis caching, average API response latency drops from 250ms to 150ms. What is the percentage reduction in latency?',
      category: 'aptitude',
      skill: 'quantitative analysis',
      options: ['35%', '40%', '45%', '60%'],
      correctAnswer: 1,
      explanation: '(250 - 150) / 250 = 100 / 250 = 40% reduction.',
    },
    {
      questionText:
        'In a placement drive of 200 students, 70% clear the coding screen and 25% of those clear the final interview. How many students receive offers?',
      category: 'aptitude',
      skill: 'data interpretation',
      options: ['25', '35', '40', '45'],
      correctAnswer: 1,
      explanation: '200 * 0.70 = 140; 140 * 0.25 = 35 offers.',
    },
    {
      questionText:
        'What is the average-case time complexity of looking up a key in a well-sized hash table?',
      category: 'problemSolving',
      skill: 'data structures & algorithms',
      options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
      correctAnswer: 0,
      explanation: 'Hash tables compute the bucket index directly in O(1) average time.',
    },
    {
      questionText:
        'What does `console.log([1, 2, 3, 4].filter(n => n % 2 === 0).map(n => n * 3))` output?',
      category: 'problemSolving',
      skill: 'code output',
      options: ['[3, 9]', '[6, 12]', '[2, 4]', '[3, 6, 9, 12]'],
      correctAnswer: 1,
      explanation: 'filter keeps [2, 4] and map multiplies each by 3 -> [6, 12].',
    },
    {
      questionText:
        'Which HTTP status code should an Express REST API return when a client passes a malformed MongoDB ObjectId in URL params?',
      category: 'problemSolving',
      skill: 'api debugging',
      options: ['200 OK', '400 Bad Request', '403 Forbidden', '503 Service Unavailable'],
      correctAnswer: 1,
      explanation: '400 Bad Request signals invalid client input syntax before DB querying.',
    },
    {
      questionText: `When writing asynchronous backend/frontend logic in ${techSkills[0]}, why should Promises or async/await calls be wrapped in try/catch or error middleware?`,
      category: 'resumeTech',
      skill: techSkills[0],
      options: [
        'To prevent unhandled promise rejections and return structured HTTP errors',
        'Because async functions cannot return JSON objects otherwise',
        'To disable CORS checks in browsers',
        'To automatically cache database writes',
      ],
      correctAnswer: 0,
      explanation: 'Handling async rejections prevents process crashes and returns clean error responses.',
    },
    {
      questionText: `In ${techSkills[1]}, what is the main advantage of separating reusable UI cards from page-level data fetching?`,
      category: 'resumeTech',
      skill: techSkills[1],
      options: [
        'Components stay modular, testable, and free of duplicated API logic',
        'It eliminates the need for state management',
        'It allows CSS files to execute database queries',
        'It skips browser DOM rendering completely',
      ],
      correctAnswer: 0,
      explanation: 'Presentational components stay decoupled and reusable across views.',
    },
    {
      questionText: `Why is input validation middleware executed before controller/database logic in ${techSkills[2]} services?`,
      category: 'resumeTech',
      skill: techSkills[2],
      options: [
        'To reject malformed payloads early with 400 status before hitting the database',
        'Because databases cannot store strings',
        'To increase response payload size',
        'To bypass Express routing order',
      ],
      correctAnswer: 0,
      explanation: 'Early validation prevents bad queries, crashes, and injection issues.',
    },
    {
      questionText: `In ${techSkills[3]} data modeling, what does creating an index on a frequently queried field improve?`,
      category: 'resumeTech',
      skill: techSkills[3],
      options: [
        'Read query speed by avoiding full collection/table scans',
        'Automatic PDF text extraction',
        'Frontend bundle minification',
        'Client-side CSS animations',
      ],
      correctAnswer: 0,
      explanation: 'Indexes let the database locate matching records directly without scanning every row.',
    },
  ];

  return {
    missingSkills: missingSkills.slice(0, 8),
    questions,
    source: 'deterministic',
  };
}

/**
 * Normalizes Gemini's raw MCQ array into Member 2's strict `Assessment` question schema.
 */
function normalizeAndValidateQuestions(rawQuestions, claimedSkills) {
  if (!Array.isArray(rawQuestions) || rawQuestions.length !== 10) {
    return null;
  }

  const claimedLower = new Set(claimedSkills.map((s) => s.toLowerCase()));
  const normalized = [];

  for (const q of rawQuestions) {
    if (!q || typeof q !== 'object') return null;

    const category = q.category || q.pillar;
    if (!['aptitude', 'problemSolving', 'resumeTech'].includes(category)) return null;

    const questionText = String(q.questionText || q.question || '').trim();
    const skill = String(q.skill || '').trim();
    const explanation = String(q.explanation || 'Evaluated against core concept.').trim();
    if (!questionText || !skill) return null;

    if (!Array.isArray(q.options) || q.options.length !== 4) return null;
    const options = q.options.map((o) => String(o || '').trim());
    if (options.some((o) => !o)) return null;
    if (new Set(options.map((o) => o.toLowerCase())).size !== 4) return null;

    let correctAnswer = q.correctAnswer;
    if (typeof correctAnswer === 'string') {
      const idx = options.findIndex((opt) => opt.toLowerCase() === correctAnswer.trim().toLowerCase());
      correctAnswer = idx;
    }
    if (!Number.isInteger(correctAnswer) || correctAnswer < 0 || correctAnswer > 3) {
      return null;
    }

    if (category === 'resumeTech' && !claimedLower.has(skill.toLowerCase())) {
      // Snap skill label cleanly to first matching claimed skill if close, else keep strict check
      const matched = claimedSkills.find(
        (cs) => cs.toLowerCase().includes(skill.toLowerCase()) || skill.toLowerCase().includes(cs.toLowerCase())
      );
      if (!matched) return null;
    }

    normalized.push({
      questionText,
      category,
      options,
      correctAnswer,
      skill: skill.toLowerCase(),
      explanation,
    });
  }

  const counts = normalized.reduce(
    (acc, q) => {
      acc[q.category] = (acc[q.category] || 0) + 1;
      return acc;
    },
    { aptitude: 0, problemSolving: 0, resumeTech: 0 }
  );

  if (counts.aptitude !== 3 || counts.problemSolving !== 3 || counts.resumeTech !== 4) {
    return null;
  }

  return normalized;
}

async function generateWithGemini(candidate, domain, claimedSkills) {
  const expectedSkills = DOMAIN_SKILLS[domain] || DOMAIN_SKILLS['Web Development'];
  const prompt = `You are a technical assessment generator for CareerBridge AI.
Target Role: "${candidate.targetRole}"
Domain: "${domain}"
Claimed Skills: ${claimedSkills.join(', ')}
Expected Domain Skills: ${expectedSkills.join(', ')}

Generate:
1. "missingSkills": skills expected for the target role/domain that are NOT in Claimed Skills.
2. "questions": EXACTLY 10 MCQs distributed strictly as:
   - 3 with category "aptitude"
   - 3 with category "problemSolving" (code output, debugging, algorithms)
   - 4 with category "resumeTech" (each testing one skill strictly from Claimed Skills)

Return ONLY valid JSON:
{
  "missingSkills": ["string"],
  "questions": [
    {
      "questionText": "string",
      "category": "aptitude | problemSolving | resumeTech",
      "skill": "string",
      "options": ["opt0", "opt1", "opt2", "opt3"],
      "correctAnswer": 0,
      "explanation": "string"
    }
  ]
}`;

  try {
    const parsed = await generateGeminiJson({
      prompt,
      temperature: 0.3,
      timeoutMessage: 'Gemini diagnostic request timed out.',
    });

    const normalizedQuestions = normalizeAndValidateQuestions(parsed.questions, claimedSkills);
    if (!normalizedQuestions || !Array.isArray(parsed.missingSkills)) {
      throw new Error('Gemini returned malformed diagnostic JSON schema.');
    }

    return {
      missingSkills: parsed.missingSkills
        .filter((s) => typeof s === 'string' && s.trim())
        .map((s) => s.trim()),
      questions: normalizedQuestions,
      source: 'gemini',
    };
  } catch (err) {
    console.warn(`Gemini diagnostic fallback activated: ${err.message}`);
    return null;
  }
}

/**
 * POST /api/diagnostic/generate
 */
async function generateDiagnostic(candidateId, { regenerate = false } = {}) {
  const candidate = await Candidate.findById(candidateId);
  if (!candidate) {
    throw createHttpError(404, 'Candidate not found');
  }

  const claimedSkills = Array.isArray(candidate.claimedSkills)
    ? candidate.claimedSkills.filter((s) => typeof s === 'string' && s.trim()).map((s) => s.trim())
    : [];

  if (claimedSkills.length === 0) {
    throw createHttpError(400, 'Candidate has no claimed skills to assess.');
  }

  if (!regenerate) {
    const existing = await Assessment.findOne({
      candidate: candidate._id,
      status: 'generated',
    }).sort({ createdAt: -1 });

    if (existing && Array.isArray(existing.questions) && existing.questions.length === 10) {
      return {
        assessmentId: String(existing._id),
        candidateId: String(candidate._id),
        domain: candidate.domain || 'Web Development',
        claimedSkills: candidate.claimedSkills,
        missingSkills: candidate.missingSkills || [],
        source: 'existing',
        questions: existing.questions.map(formatQuestionForClient),
      };
    }
  }

  const domain = candidate.domain || 'Web Development';
  const generated =
    (await generateWithGemini(candidate, domain, claimedSkills)) ||
    buildFallbackDiagnosticPayload(candidate, domain, claimedSkills);

  const assessment = await Assessment.create({
    candidate: candidate._id,
    questions: generated.questions,
    status: 'generated',
  });

  const mergedMissing = Candidate.normalizeSkills([
    ...(candidate.missingSkills || []),
    ...(generated.missingSkills || []),
  ]);

  candidate.missingSkills = mergedMissing;
  candidate.latestAssessment = assessment._id;
  await candidate.save();

  return {
    assessmentId: String(assessment._id),
    candidateId: String(candidate._id),
    domain,
    claimedSkills: candidate.claimedSkills,
    missingSkills: candidate.missingSkills,
    source: generated.source,
    questions: assessment.questions.map(formatQuestionForClient),
  };
}

/**
 * Resolves a submitted option (0..3 integer or exact option string) into index 0..3.
 */
function resolveSelectedIndex(answer, questionDoc) {
  const raw =
    answer.selectedOption !== undefined ? answer.selectedOption : answer.selectedIndex;

  if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 && raw <= 3) {
    return raw;
  }

  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (/^[0-3]$/.test(trimmed)) {
      return Number(trimmed);
    }
    const idx = (questionDoc.options || []).findIndex(
      (opt) => opt.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (idx >= 0) return idx;
  }

  return -1;
}

/**
 * POST /api/diagnostic/evaluate
 */
async function evaluateDiagnostic({ candidateId, assessmentId, answers }) {
  if (!Array.isArray(answers) || answers.length !== 10) {
    throw createHttpError(400, 'Exactly 10 answers must be submitted.');
  }

  const candidate = await Candidate.findById(candidateId);
  if (!candidate) {
    throw createHttpError(404, 'Candidate not found');
  }

  const assessment = assessmentId
    ? await Assessment.findById(assessmentId)
    : await Assessment.findOne({ candidate: candidate._id, status: 'generated' }).sort({ createdAt: -1 });

  if (!assessment) {
    throw createHttpError(404, 'Assessment not found.');
  }

  if (String(assessment.candidate) !== String(candidate._id)) {
    throw createHttpError(400, 'Assessment does not belong to this candidate.');
  }

  if (assessment.status === 'evaluated') {
    throw createHttpError(409, 'Assessment has already been evaluated.');
  }

  const byObjectId = new Map();
  const byNumber = new Map();
  assessment.questions.forEach((q, idx) => {
    byObjectId.set(String(q._id), q);
    byNumber.set(idx + 1, q);
  });

  const normalizedAnswers = [];
  const seenQuestions = new Set();

  for (let i = 0; i < answers.length; i++) {
    const ans = answers[i];
    if (!ans || typeof ans !== 'object') {
      throw createHttpError(400, `Invalid answer at index ${i}.`);
    }

    const qKey = ans.questionId;
    const questionDoc =
      byObjectId.get(String(qKey)) ||
      (Number.isInteger(Number(qKey)) ? byNumber.get(Number(qKey)) : null) ||
      assessment.questions[i];

    if (!questionDoc) {
      throw createHttpError(400, `Question not found for answer at index ${i}.`);
    }

    const qIdStr = String(questionDoc._id);
    if (seenQuestions.has(qIdStr)) {
      throw createHttpError(400, `Duplicate answer for question ${qIdStr}.`);
    }
    seenQuestions.add(qIdStr);

    const selectedOption = resolveSelectedIndex(ans, questionDoc);
    if (selectedOption < 0 || selectedOption > 3) {
      throw createHttpError(400, `Invalid selectedOption for question ${qIdStr}.`);
    }

    const isCorrect = selectedOption === questionDoc.correctAnswer;
    normalizedAnswers.push({
      questionDoc,
      entry: {
        questionId: questionDoc._id,
        selectedOption,
        isCorrect,
      },
    });
  }

  const totals = {
    aptitude: { correct: 0, total: 0 },
    problemSolving: { correct: 0, total: 0 },
    resumeTech: { correct: 0, total: 0 },
  };
  const skillStats = new Map();

  for (const { questionDoc, entry } of normalizedAnswers) {
    const cat = questionDoc.category;
    totals[cat].total += 1;
    if (entry.isCorrect) totals[cat].correct += 1;

    if (cat === 'resumeTech' && questionDoc.skill) {
      const skillKey = questionDoc.skill.trim().toLowerCase();
      const prev = skillStats.get(skillKey) || { correct: 0, total: 0 };
      prev.total += 1;
      if (entry.isCorrect) prev.correct += 1;
      skillStats.set(skillKey, prev);
    }
  }

  const pct = ({ correct, total }) => (total === 0 ? 0 : Math.round((correct / total) * 100));
  const pillarScores = {
    aptitude: pct(totals.aptitude),
    problemSolving: pct(totals.problemSolving),
    resumeTech: pct(totals.resumeTech),
  };

  const totalCorrect = normalizedAnswers.filter((a) => a.entry.isCorrect).length;
  const readinessScore = Math.round((totalCorrect / 10) * 100);
  const quizPassed = readinessScore >= QUIZ_PASS_THRESHOLD;
  const progressionState = quizPassed
    ? PROGRESSION_STATES.QUIZ_PASSED
    : PROGRESSION_STATES.RESUME_ANALYZED;

  const newlyVerified = [];
  const newlyNeedsRevision = [];
  for (const [skill, stats] of skillStats.entries()) {
    const score = (stats.correct / stats.total) * 100;
    if (score >= 60) {
      newlyVerified.push(skill);
    } else {
      newlyNeedsRevision.push(skill);
    }
  }

  const verifiedSet = new Set(Candidate.normalizeSkills([...(candidate.verifiedSkills || []), ...newlyVerified]));
  const revisionSet = new Set(
    Candidate.normalizeSkills([...(candidate.needsRevisionSkills || []), ...newlyNeedsRevision])
  );
  for (const skill of verifiedSet) {
    revisionSet.delete(skill);
  }

  candidate.verifiedSkills = [...verifiedSet];
  candidate.needsRevisionSkills = [...revisionSet];
  candidate.skillGaps = Candidate.normalizeSkills([
    ...(candidate.missingSkills || []),
    ...candidate.needsRevisionSkills,
  ]);
  candidate.pillarScores = pillarScores;
  candidate.overallScore = readinessScore;
  candidate.resumeAnalyzed = true;
  candidate.quizPassed = quizPassed;
  candidate.progressionState = progressionState;
  candidate.latestAssessment = assessment._id;
  candidate.roadmapHash = '';
  candidate.coursesHash = '';
  await candidate.save();

  assessment.answers = normalizedAnswers.map((a) => a.entry);
  assessment.pillarScores = pillarScores;
  assessment.totalScore = readinessScore;
  assessment.status = 'evaluated';
  assessment.evaluatedAt = new Date();
  await assessment.save();

  const questionReview = normalizedAnswers.map(({ questionDoc, entry }) => ({
    questionId: String(questionDoc._id),
    questionText: questionDoc.questionText,
    category: questionDoc.category,
    skill: questionDoc.skill || '',
    options: Array.isArray(questionDoc.options) ? questionDoc.options : [],
    selectedOption: entry.selectedOption,
    correctAnswer: questionDoc.correctAnswer,
    isCorrect: entry.isCorrect,
    explanation: questionDoc.explanation || '',
  }));

  return {
    assessmentId: String(assessment._id),
    candidateId: String(candidate._id),
    readinessScore,
    overallScore: readinessScore,
    quizPassed,
    passThreshold: QUIZ_PASS_THRESHOLD,
    progressionState,
    pillarScores,
    scores: {
      aptitude: pillarScores.aptitude,
      problemSolving: pillarScores.problemSolving,
      resumeTech: pillarScores.resumeTech,
      total: totalCorrect,
      percentage: readinessScore,
    },
    verifiedSkills: candidate.verifiedSkills,
    needsRevisionSkills: candidate.needsRevisionSkills,
    missingSkills: candidate.missingSkills || [],
    questionReview,
    candidate: {
      _id: candidate._id,
      name: candidate.name,
      email: candidate.email,
      targetRole: candidate.targetRole,
      domain: candidate.domain,
      experienceLevel: candidate.experienceLevel || 'Fresher / Student',
      location: candidate.location,
      interests: candidate.interests,
      resumeAnalyzed: candidate.resumeAnalyzed,
      quizPassed: candidate.quizPassed,
      progressionState: candidate.progressionState,
      claimedSkills: candidate.claimedSkills,
      detectedSkills: candidate.detectedSkills || candidate.claimedSkills,
      verifiedSkills: candidate.verifiedSkills,
      needsRevisionSkills: candidate.needsRevisionSkills,
      missingSkills: candidate.missingSkills,
      skillGaps: candidate.skillGaps || candidate.missingSkills,
      pillarScores: candidate.pillarScores,
      overallScore: candidate.overallScore,
      extractedProfile: candidate.extractedProfile,
      requiredSkillsAnalysis: candidate.requiredSkillsAnalysis,
    },
  };
}

module.exports = {
  generateDiagnostic,
  evaluateDiagnostic,
};
