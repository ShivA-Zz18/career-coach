const express = require('express');

const Candidate = require('../models/Candidate');
const { QUIZ_PASS_THRESHOLD, PROGRESSION_STATES } = require('../config/constants');
const { validateObjectId, validateCandidatePatch } = require('../middleware/validateMiddleware');

const router = express.Router();

const CATEGORIES = ['aptitude', 'problemSolving', 'resumeTech'];
const SUMMARY_FIELDS =
  'name email targetRole domain experienceLevel interests resumeFileName resumeAnalyzed quizPassed progressionState overallScore createdAt updatedAt';

/**
 * Coerces a stored numeric value to a finite number, defaulting to 0.
 * @param {*} value Stored value.
 * @returns {number} Safe number.
 */
function toNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/**
 * Converts a stored string array into a safe string array.
 * @param {*} value Stored value.
 * @returns {string[]} Array of strings, never undefined.
 */
function toStringArray(value) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => (typeof item === 'string' ? item : String(item)));
}

/**
 * Shapes a candidate document for the API summary.
 * @param {*} candidate Lean candidate document.
 * @param {boolean} includeUpdatedAt Adds updatedAt for mutation responses.
 * @returns {object} Candidate summary.
 */
function toCandidateSummary(candidate, includeUpdatedAt) {
  const resumeAnalyzed =
    typeof candidate.resumeAnalyzed === 'boolean'
      ? candidate.resumeAnalyzed
      : Boolean(candidate.resumeFileName || (candidate.claimedSkills || []).length > 0);
  const quizPassed =
    typeof candidate.quizPassed === 'boolean'
      ? candidate.quizPassed
      : Number(candidate.overallScore) >= QUIZ_PASS_THRESHOLD &&
        Array.isArray(candidate.verifiedSkills) &&
        candidate.verifiedSkills.length > 0;
  const progressionState =
    candidate.progressionState ||
    (quizPassed
      ? PROGRESSION_STATES.QUIZ_PASSED
      : resumeAnalyzed
      ? PROGRESSION_STATES.RESUME_ANALYZED
      : PROGRESSION_STATES.LOCKED);

  const summary = {
    id: String(candidate._id),
    name: typeof candidate.name === 'string' ? candidate.name : '',
    email: typeof candidate.email === 'string' ? candidate.email : '',
    targetRole: typeof candidate.targetRole === 'string' ? candidate.targetRole : '',
    domain: typeof candidate.domain === 'string' ? candidate.domain : '',
    experienceLevel: typeof candidate.experienceLevel === 'string' ? candidate.experienceLevel : 'Fresher / Student',
    interests: Array.isArray(candidate.interests) ? candidate.interests.slice() : [],
    resumeFileName: typeof candidate.resumeFileName === 'string' ? candidate.resumeFileName : '',
    resumeAnalyzed,
    quizPassed,
    progressionState,
    overallScore: toNumber(candidate.overallScore),
    createdAt: candidate.createdAt
  };
  if (includeUpdatedAt) summary.updatedAt = candidate.updatedAt;
  return summary;
}

/**
 * Shapes a pillar score group without undefined values.
 * @param {*} source Stored pillar scores.
 * @returns {{aptitude: number, problemSolving: number, resumeTech: number}} Safe pillar scores.
 */
function toPillarScores(source) {
  const scores = source && typeof source === 'object' ? source : {};
  return {
    aptitude: toNumber(scores.aptitude),
    problemSolving: toNumber(scores.problemSolving),
    resumeTech: toNumber(scores.resumeTech)
  };
}

/**
 * Tells whether a populated latestAssessment is a real assessment document.
 * @param {*} value Populated value.
 * @returns {boolean} True when it carries an assessment status.
 */
function isAssessmentDocument(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value) && typeof value.status === 'string';
}

/**
 * Strips answers and solution data from questions unless the quiz is evaluated.
 * @param {*} questions Stored questions.
 * @param {boolean} isEvaluated Whether answers may be revealed.
 * @returns {object[]} Fresh sanitized question objects.
 */
function sanitizeQuestions(questions, isEvaluated) {
  if (!Array.isArray(questions)) return [];
  return questions.map((question) => {
    const safeQuestion = {
      id: String(question._id),
      questionText: typeof question.questionText === 'string' ? question.questionText : '',
      category: typeof question.category === 'string' ? question.category : '',
      options: Array.isArray(question.options) ? question.options.slice() : [],
      skill: typeof question.skill === 'string' ? question.skill : ''
    };
    if (isEvaluated) {
      safeQuestion.correctAnswer = toNumber(question.correctAnswer);
      safeQuestion.explanation = typeof question.explanation === 'string' ? question.explanation : '';
    }
    return safeQuestion;
  });
}

/**
 * Shapes stored answers into fresh plain objects, dropping answers whose
 * questionId does not belong to this quiz's questions.
 * @param {*} answers Stored answers.
 * @param {Set<string>} questionIds Ids of the sanitized questions.
 * @returns {object[]} Sanitized answers that join back to a question.
 */
function sanitizeAnswers(answers, questionIds) {
  if (!Array.isArray(answers)) return [];
  const sanitized = [];
  for (const answer of answers) {
    if (!answer || !answer.questionId) continue;
    const questionId = String(answer.questionId);
    if (!questionIds.has(questionId)) continue;
    sanitized.push({
      questionId,
      selectedOption: toNumber(answer.selectedOption),
      isCorrect: answer.isCorrect === true
    });
  }
  return sanitized;
}

/**
 * Joins answers to questions by question id and groups results by category.
 * @param {object[]} questions Sanitized questions.
 * @param {object[]} answers Sanitized answers.
 * @returns {object} Per-category totals, correct counts and rounded scores.
 */
function buildBreakdown(questions, answers) {
  const answersByQuestionId = new Map();
  for (const answer of answers) {
    if (answer.questionId) answersByQuestionId.set(answer.questionId, answer);
  }

  const breakdown = {};
  for (const category of CATEGORIES) {
    const categoryQuestions = questions.filter((question) => question.category === category);
    const total = categoryQuestions.length;
    let correct = 0;
    for (const question of categoryQuestions) {
      const answer = answersByQuestionId.get(question.id);
      if (answer && answer.isCorrect) correct += 1;
    }
    const score = total === 0 ? 0 : Math.round((correct / total) * 100);
    breakdown[category] = { total, correct, score };
  }
  return breakdown;
}

router.get('/:id', validateObjectId('id'), async (req, res, next) => {
  try {
    const candidate = await Candidate.findById(req.params.id)
      .select('-resumeText')
      .populate({ path: 'latestAssessment', options: { lean: true } })
      .lean();

    if (!candidate) {
      return res.status(404).json({ success: false, message: 'Candidate not found' });
    }

    const assessment = isAssessmentDocument(candidate.latestAssessment) ? candidate.latestAssessment : null;
    const isEvaluated = assessment !== null && assessment.status === 'evaluated';

    const questions = sanitizeQuestions(assessment ? assessment.questions : [], isEvaluated);
    const questionIds = new Set(questions.map((question) => question.id));
    const answers = isEvaluated ? sanitizeAnswers(assessment.answers, questionIds) : [];
    const breakdown = buildBreakdown(questions, answers);
    const correctCount = answers.filter((answer) => answer.isCorrect).length;
    const summary = toCandidateSummary(candidate, false);
    const questionReview = isEvaluated
      ? questions.map((question) => {
          const answer = answers.find((a) => a.questionId === question.id);
          return {
            questionId: question.id,
            questionText: question.questionText,
            category: question.category,
            skill: question.skill,
            options: question.options,
            selectedOption: answer ? answer.selectedOption : -1,
            correctAnswer: question.correctAnswer,
            isCorrect: Boolean(answer && answer.isCorrect),
            explanation: question.explanation || '',
          };
        })
      : [];

    const quiz = {
      status: assessment === null ? 'not_started' : isEvaluated ? 'evaluated' : 'generated',
      pillarScores: toPillarScores(assessment ? assessment.pillarScores : candidate.pillarScores),
      totalScore: assessment ? toNumber(assessment.totalScore) : 0,
      overallScore: toNumber(candidate.overallScore),
      readinessScore: toNumber(candidate.overallScore),
      quizPassed: summary.quizPassed,
      passThreshold: QUIZ_PASS_THRESHOLD,
      answeredCount: answers.length,
      correctCount,
      breakdown,
      answers,
      questions,
      questionReview
    };

    return res.status(200).json({
      success: true,
      data: {
        candidate: summary,
        progression: {
          state: summary.progressionState,
          resumeAnalyzed: summary.resumeAnalyzed,
          quizPassed: summary.quizPassed,
          passThreshold: QUIZ_PASS_THRESHOLD,
        },
        skills: {
          claimedSkills: toStringArray(candidate.claimedSkills),
          detectedSkills: toStringArray(
            (candidate.detectedSkills || []).length > 0 ? candidate.detectedSkills : candidate.claimedSkills
          ),
          missingSkills: toStringArray(candidate.missingSkills),
          skillGaps: toStringArray(
            (candidate.skillGaps || []).length > 0 ? candidate.skillGaps : candidate.missingSkills
          ),
          verifiedSkills: toStringArray(candidate.verifiedSkills),
          needsRevisionSkills: toStringArray(candidate.needsRevisionSkills)
        },
        quiz,
        roadmap: Array.isArray(candidate.roadmap) ? candidate.roadmap : [],
        courses: Array.isArray(candidate.courses) ? candidate.courses : []
      }
    });
  } catch (error) {
    return next(error);
  }
});

router.patch('/:id', validateObjectId('id'), validateCandidatePatch, async (req, res, next) => {
  try {
    const updatePayload = {
      ...req.cleanBody,
      roadmapHash: '',
      coursesHash: '',
    };
    const candidate = await Candidate.findByIdAndUpdate(
      req.params.id,
      { $set: updatePayload },
      { new: true, runValidators: true, context: 'query' }
    )
      .select(SUMMARY_FIELDS)
      .lean();

    if (!candidate) {
      return res.status(404).json({ success: false, message: 'Candidate not found' });
    }

    return res.status(200).json({
      success: true,
      message: 'Candidate updated',
      data: { candidate: toCandidateSummary(candidate, true) }
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
