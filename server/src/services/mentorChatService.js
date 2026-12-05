'use strict';

const mongoose = require('mongoose');
const Candidate = require('../models/Candidate');
const { generateGeminiJson } = require('./geminiClient');

/**
 * Merges DB candidate data (authoritative) with lightweight client session metadata.
 */
async function resolveMentorContext(candidateId, clientContext = {}) {
  let dbCandidate = null;
  if (candidateId && mongoose.Types.ObjectId.isValid(candidateId)) {
    dbCandidate = await Candidate.findById(candidateId)
      .select(
        'name targetRole domain experienceLevel claimedSkills detectedSkills missingSkills skillGaps verifiedSkills needsRevisionSkills overallScore pillarScores progressionState roadmap'
      )
      .lean()
      .catch(() => null);
  }

  const detectedSkills =
    dbCandidate?.detectedSkills?.length > 0
      ? dbCandidate.detectedSkills
      : dbCandidate?.claimedSkills?.length > 0
      ? dbCandidate.claimedSkills
      : Array.isArray(clientContext.detectedSkills)
      ? clientContext.detectedSkills
      : [];

  const verifiedSkills =
    dbCandidate?.verifiedSkills ||
    (Array.isArray(clientContext.verifiedSkills) ? clientContext.verifiedSkills : []);

  const needsRevisionSkills =
    dbCandidate?.needsRevisionSkills ||
    (Array.isArray(clientContext.needsRevisionSkills) ? clientContext.needsRevisionSkills : []);

  const missingSkills =
    dbCandidate?.missingSkills ||
    dbCandidate?.skillGaps ||
    (Array.isArray(clientContext.skillGaps) ? clientContext.skillGaps : []);

  const skillGaps = [...new Set([...needsRevisionSkills, ...missingSkills].filter(Boolean))];
  const roadmapWeeks = Array.isArray(dbCandidate?.roadmap)
    ? dbCandidate.roadmap
    : Array.isArray(clientContext.roadmapWeeks)
    ? clientContext.roadmapWeeks
    : [];

  return {
    name: dbCandidate?.name || clientContext.name || 'Student',
    targetRole: dbCandidate?.targetRole || clientContext.targetRole || 'Software Developer',
    domain: dbCandidate?.domain || clientContext.domain || 'Software Engineering',
    experienceLevel: dbCandidate?.experienceLevel || clientContext.experienceLevel || 'Fresher / Student',
    quizScore:
      typeof dbCandidate?.overallScore === 'number'
        ? dbCandidate.overallScore
        : typeof clientContext.quizScore === 'number'
        ? clientContext.quizScore
        : null,
    progressionState:
      dbCandidate?.progressionState || clientContext.progressionState || 'LOCKED',
    detectedSkills,
    verifiedSkills,
    needsRevisionSkills,
    missingSkills,
    skillGaps,
    currentStage: clientContext.currentPage || clientContext.currentStage || 'Career Coach',
    roadmapSummary: roadmapWeeks
      .slice(0, 4)
      .map((w) => `Week ${w.week}: ${w.title || w.objective || 'Focus milestone'}`)
      .join(' | '),
  };
}

/**
 * Context-aware deterministic fallback when all Gemini keys fail or quota is exhausted.
 */
function buildDeterministicMentorReply(message, ctx) {
  const lower = String(message || '').toLowerCase();
  const topGap = ctx.skillGaps[0] || 'REST APIs & Testing';
  const weakSkill = ctx.needsRevisionSkills[0] || ctx.skillGaps[0] || 'core problem solving';

  if (lower.includes('quiz') || lower.includes('weak')) {
    return [
      `### Quiz Performance Review (${ctx.targetRole})`,
      ctx.quizScore !== null
        ? `- **Latest Diagnostic Score:** ${ctx.quizScore}% (pass threshold is 60%).`
        : '- You have not completed the 10-question diagnostic quiz yet.',
      ctx.needsRevisionSkills.length > 0
        ? `- **Topics to revise first:** ${ctx.needsRevisionSkills.join(', ')}.`
        : `- **Focus area:** Practice code-output debugging and \`${weakSkill}\` concepts.`,
      ctx.verifiedSkills.length > 0
        ? `- **Already Verified Strengths:** ${ctx.verifiedSkills.join(', ')}.`
        : '',
      '',
      '**Next Step:** Review the explanations shown under your quiz results and build one small hands-on exercise in `' +
        weakSkill +
        '` before retaking or advancing.',
    ]
      .filter(Boolean)
      .join('\n');
  }

  if (lower.includes('week') || lower.includes('roadmap') || lower.includes('learn')) {
    return [
      `### Priority Plan for ${ctx.targetRole}`,
      ctx.roadmapSummary
        ? `- **Active Roadmap Tracks:** ${ctx.roadmapSummary}`
        : `- **Recommended Top Focus:** Start with \`${topGap}\` (highest impact gap for ${ctx.targetRole}).`,
      `- **Missing Target Skills:** ${
        ctx.skillGaps.length > 0 ? ctx.skillGaps.slice(0, 4).join(', ') : 'None flagged — deepen system design!'
      }`,
      '',
      'Focus 60% of your study block on coding a working mini-module using `' +
        topGap +
        '` and 40% on reviewing fundamentals + documentation.',
    ].join('\n');
  }

  if (lower.includes('job') || lower.includes('match') || lower.includes('apply') || lower.includes('gap')) {
    return [
      `### Closing Your Top Skill Gap for ${ctx.targetRole}`,
      `- **Priority Gap:** \`${topGap}\` (alongside ${ctx.skillGaps.slice(1, 4).join(', ') || 'interview practice'}).`,
      `- **Verified Resume Skills:** ${ctx.verifiedSkills.length > 0 ? ctx.verifiedSkills.join(', ') : ctx.detectedSkills.join(', ') || 'Upload resume to populate'}.`,
      '',
      '**Actionable Strategy:**',
      `1. Build one deployable feature using \`${topGap}\` and link the repo on your resume.`,
      '2. Check the **Verified Job & Internship Portal** to see exact missing skills per listing and boost your `% Match`.',
    ].join('\n');
  }

  return [
    `### CareerBridge Mentor Guidance (${ctx.targetRole})`,
    `- **Stage:** \`${ctx.progressionState}\` (${ctx.experienceLevel}, ${ctx.domain})`,
    ctx.skillGaps.length > 0
      ? `- **Key Gaps to Target:** ${ctx.skillGaps.slice(0, 5).join(', ')}`
      : '- **Skills Detected:** ' + (ctx.detectedSkills.slice(0, 6).join(', ') || 'None yet'),
    '',
    `Ask me specifically how to study **${topGap}**, debug weak quiz topics, or improve your match score for **${ctx.targetRole}** roles.`,
  ].join('\n');
}

/**
 * Answers a student query with personalized profile, quiz, and roadmap context injected.
 */
async function answerStudentQuery({ candidateId, message, history = [], clientContext = {} }) {
  const ctx = await resolveMentorContext(candidateId, clientContext);

  const sanitizedHistory = Array.isArray(history)
    ? history
        .slice(-8)
        .filter((turn) => turn && ['user', 'assistant'].includes(turn.role) && typeof turn.content === 'string')
        .map((turn) => `${turn.role === 'user' ? 'Student' : 'Mentor'}: ${turn.content.trim().slice(0, 600)}`)
        .join('\n')
    : '';

  const systemPrompt = `You are CareerBridge AI Student Mentor — a concise, encouraging technical career coach.
Personalize your answer STRICTLY using this student's verified session context:
- Name: ${ctx.name}
- Target Role: ${ctx.targetRole} (${ctx.domain}, ${ctx.experienceLevel})
- Progression State: ${ctx.progressionState} (Current view: ${ctx.currentStage})
- Latest Quiz Score: ${ctx.quizScore !== null ? `${ctx.quizScore}%` : 'Not taken yet'}
- Verified Skills: ${ctx.verifiedSkills.join(', ') || 'None verified yet'}
- Weak / Needs Revision Skills: ${ctx.needsRevisionSkills.join(', ') || 'None'}
- Missing Target Role Skills: ${ctx.missingSkills.join(', ') || 'None'}
- Roadmap Summary: ${ctx.roadmapSummary || 'Not generated yet'}

Recent Conversation:
${sanitizedHistory || '(First turn)'}

Student Question: "${String(message).trim().slice(0, 1200)}"

Return ONLY valid JSON:
{
  "reply": "Clear, actionable markdown answer tailored to their skills, weak quiz areas, and target role (max 180 words)."
}`;

  try {
    const parsed = await generateGeminiJson({
      prompt: systemPrompt,
      temperature: 0.4,
      timeoutMessage: 'Mentor AI request timed out.',
    });

    if (!parsed || typeof parsed.reply !== 'string' || !parsed.reply.trim()) {
      throw new Error('Mentor AI returned empty or malformed JSON.');
    }

    return {
      reply: parsed.reply.trim(),
      source: 'gemini',
      contextUsed: {
        targetRole: ctx.targetRole,
        progressionState: ctx.progressionState,
        skillGapsCount: ctx.skillGaps.length,
      },
    };
  } catch (err) {
    console.warn(`Mentor chat fallback activated: ${err.message}`);
    return {
      reply: buildDeterministicMentorReply(message, ctx),
      source: 'deterministic',
      contextUsed: {
        targetRole: ctx.targetRole,
        progressionState: ctx.progressionState,
        skillGapsCount: ctx.skillGaps.length,
      },
    };
  }
}

module.exports = {
  resolveMentorContext,
  buildDeterministicMentorReply,
  answerStudentQuery,
};
