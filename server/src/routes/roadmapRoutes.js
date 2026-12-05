'use strict';

/**
 * CareerBridge AI
 * Member 4 - Roadmap and Course Recommendation Routes
 *
 * POST /api/roadmap/generate
 * GET  /api/courses/:candidateId
 */

const crypto = require('crypto');
const express = require('express');
const mongoose = require('mongoose');
const NodeCache = require('node-cache');
const Candidate = require('../models/Candidate');
const { QUIZ_PASS_THRESHOLD, PROGRESSION_STATES } = require('../config/constants');
const { findMockCandidateById } = require('../mock/mockCandidates');
const { generateRoadmap } = require('../services/roadmapService');
const { getRecommendationsForSkills, getFallbackYouTubePlaylists } = require('../services/youtubeService');

const router = express.Router();
const roadmapResponseCache = new NodeCache({ stdTTL: 3600 });
const coursesResponseCache = new NodeCache({ stdTTL: 3600 });

const USE_MOCK_DATA = process.env.USE_MOCK_DATA === 'true';

async function findCandidateById(candidateId, fields) {
  if (USE_MOCK_DATA) {
    return findMockCandidateById(candidateId);
  }
  return Candidate.findById(candidateId).select(fields);
}

function isRoadmapUnlockedForCandidate(candidate) {
  if (!candidate) return false;
  if (candidate.quizPassed === true) return true;
  if (candidate.progressionState === PROGRESSION_STATES.QUIZ_PASSED) return true;
  // Backward compatibility for legacy records without explicit boolean flags
  if (
    candidate.quizPassed === undefined &&
    Number(candidate.overallScore) >= QUIZ_PASS_THRESHOLD &&
    Array.isArray(candidate.verifiedSkills) &&
    candidate.verifiedSkills.length > 0
  ) {
    return true;
  }
  return false;
}

function buildContextHash(candidate, extra = {}) {
  const payload = {
    schemaVersion: 'v2-yt-playlists',
    id: String(candidate._id || ''),
    targetRole: candidate.targetRole || '',
    claimedSkills: [...(candidate.claimedSkills || [])].sort(),
    verifiedSkills: [...(candidate.verifiedSkills || [])].sort(),
    needsRevisionSkills: [...(candidate.needsRevisionSkills || [])].sort(),
    missingSkills: [...(candidate.missingSkills || [])].sort(),
    overallScore: candidate.overallScore || 0,
    ...extra,
  };
  return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0, 16);
}

/**
 * Enriches each week of the 4-week roadmap with 2 suggested YouTube playlists
 * matching that week's focus skills (or candidate skill gaps).
 */
async function attachYouTubePlaylistsToWeeks(roadmap, fallbackSkills = []) {
  if (!roadmap || !Array.isArray(roadmap.weeks)) return roadmap;

  const weekPrimarySkills = roadmap.weeks.map((week, idx) => {
    const skill =
      (Array.isArray(week.skills) && week.skills[0]) ||
      fallbackSkills[idx] ||
      fallbackSkills[0] ||
      'Full Stack Development';
    return String(skill).trim();
  });

  const recs = await getRecommendationsForSkills(weekPrimarySkills);
  const bySkill = new Map(recs.map((g) => [g.skill.toLowerCase(), g.playlists || []]));

  return {
    ...roadmap,
    weeks: roadmap.weeks.map((week, idx) => {
      const targetSkill = weekPrimarySkills[idx];
      const matchedPlaylists =
        bySkill.get(targetSkill.toLowerCase()) || getFallbackYouTubePlaylists(targetSkill);
      return {
        ...week,
        playlists: matchedPlaylists.slice(0, 2).map((p) => ({
          playlistId: p.playlistId,
          title: p.title,
          channelTitle: p.channelTitle || 'YouTube',
          thumbnail: p.thumbnail || null,
          url: p.url,
          skill: targetSkill,
          source: 'YouTube',
        })),
      };
    }),
  };
}

/**
 * Maps Member 4's detailed 4-week roadmap into Member 2's `Candidate.roadmap` schema.
 */
function toCandidateRoadmapSteps(roadmap) {
  if (!roadmap || !Array.isArray(roadmap.weeks)) return [];
  return roadmap.weeks.map((week) => ({
    week: week.week,
    title: week.objective || `Week ${week.week}`,
    focusSkills: Array.isArray(week.skills) ? week.skills : [],
    tasks: Array.isArray(week.days)
      ? week.days.map(
          (d) =>
            `Day ${d.day}: ${d.topic}${
              Array.isArray(d.tasks) && d.tasks[0] ? ` — ${d.tasks[0]}` : ''
            }`
        )
      : [],
    goal: week.milestone || '',
    recommendedPlaylists: Array.isArray(week.playlists)
      ? week.playlists.slice(0, 2).map((p) => ({
          title: p.title,
          url: p.url,
          channelTitle: p.channelTitle || 'YouTube',
          skill: p.skill || '',
        }))
      : [],
  }));
}

/**
 * Maps grouped playlists + curated free courses into Member 2's `Candidate.courses` schema.
 */
function toCandidateCourses(recommendations) {
  const flat = [];
  for (const group of recommendations || []) {
    for (const p of (group.playlists || []).slice(0, 2)) {
      flat.push({
        skill: group.skill,
        title: p.title,
        url: p.url,
        channel: p.channelTitle || 'YouTube',
        source: 'YouTube',
        type: 'playlist',
      });
    }
    for (const c of group.freeCourses || []) {
      flat.push({
        skill: group.skill,
        title: c.title,
        url: c.url,
        channel: c.channel,
        source: c.source,
        type: c.type || 'course',
      });
    }
  }
  return flat;
}

/**
 * POST /api/roadmap/generate
 * Requires `QUIZ_PASSED` progression unlock, checks resume+quiz hash cache,
 * and persists the 4-week roadmap onto `Candidate.roadmap`.
 */
router.post('/roadmap/generate', async (req, res) => {
  try {
    const { candidateId, forceRefresh = false } = req.body || {};
    const dailyStudyHours =
      req.body?.dailyStudyHours === undefined ? 2 : req.body.dailyStudyHours;

    if (!candidateId || !mongoose.Types.ObjectId.isValid(candidateId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid candidate ID.',
      });
    }

    if (
      typeof dailyStudyHours !== 'number' ||
      !Number.isFinite(dailyStudyHours) ||
      dailyStudyHours <= 0 ||
      dailyStudyHours > 24
    ) {
      return res.status(400).json({
        success: false,
        message: 'Daily study hours must be between 0 and 24.',
      });
    }

    const candidate = await findCandidateById(
      candidateId,
      'name targetRole interests claimedSkills missingSkills verifiedSkills needsRevisionSkills pillarScores overallScore resumeAnalyzed quizPassed progressionState roadmapHash roadmapCachedPayload'
    );

    if (!candidate) {
      return res.status(404).json({
        success: false,
        message: 'Candidate not found.',
      });
    }

    if (!USE_MOCK_DATA && !isRoadmapUnlockedForCandidate(candidate)) {
      return res.status(403).json({
        success: false,
        code: 'ROADMAP_LOCKED',
        progressionState: candidate.progressionState || PROGRESSION_STATES.LOCKED,
        requiredThreshold: QUIZ_PASS_THRESHOLD,
        message: `Roadmap is locked until you analyze your resume and pass the skill quiz with at least ${QUIZ_PASS_THRESHOLD}%.`,
      });
    }

    const hash = buildContextHash(candidate, { dailyStudyHours });
    if (!forceRefresh) {
      const memCached = roadmapResponseCache.get(`${candidateId}:${hash}`);
      if (memCached) {
        return res.status(200).json({
          success: true,
          cached: true,
          contextHash: hash,
          message: 'Roadmap loaded from cache.',
          data: memCached,
        });
      }

      if (candidate.roadmapHash === hash && candidate.roadmapCachedPayload?.weeks?.length === 4) {
        roadmapResponseCache.set(`${candidateId}:${hash}`, candidate.roadmapCachedPayload);
        return res.status(200).json({
          success: true,
          cached: true,
          contextHash: hash,
          message: 'Roadmap loaded from saved profile.',
          data: candidate.roadmapCachedPayload,
        });
      }
    }

    const diagnostic = {
      missingSkills: candidate.missingSkills || [],
      needsRevisionSkills: candidate.needsRevisionSkills || [],
      verifiedSkills: candidate.verifiedSkills || [],
      pillarScores: candidate.pillarScores || {},
      overallScore: candidate.overallScore,
    };

    const rawRoadmap = await generateRoadmap({
      candidate: typeof candidate.toObject === 'function' ? candidate.toObject() : candidate,
      diagnostic,
      dailyStudyHours,
    });

    const fallbackGapSkills = [
      ...new Set([
        ...(candidate.missingSkills || []),
        ...(candidate.needsRevisionSkills || []),
        ...(candidate.claimedSkills || []),
      ]),
    ];
    const roadmap = await attachYouTubePlaylistsToWeeks(rawRoadmap, fallbackGapSkills);

    roadmapResponseCache.set(`${candidateId}:${hash}`, roadmap);

    if (!USE_MOCK_DATA) {
      await Candidate.findByIdAndUpdate(candidateId, {
        $set: {
          roadmap: toCandidateRoadmapSteps(roadmap),
          roadmapHash: hash,
          roadmapCachedPayload: roadmap,
        },
      });
    }

    return res.status(200).json({
      success: true,
      cached: false,
      contextHash: hash,
      message: 'Roadmap generated successfully.',
      data: roadmap,
    });
  } catch (error) {
    console.error('Roadmap generation failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to generate roadmap.',
    });
  }
});

/**
 * GET /api/courses/:candidateId
 * Recommends YouTube playlists + curated freeCodeCamp/NPTEL courses for candidate skill gaps
 * with hash-based caching and progression lock check.
 */
router.get('/courses/:candidateId', async (req, res) => {
  try {
    const { candidateId } = req.params;
    const forceRefresh = req.query?.forceRefresh === 'true';

    if (!candidateId || !mongoose.Types.ObjectId.isValid(candidateId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid candidate ID.',
      });
    }

    const candidate = await findCandidateById(
      candidateId,
      'targetRole claimedSkills missingSkills needsRevisionSkills verifiedSkills overallScore resumeAnalyzed quizPassed progressionState coursesHash coursesCachedPayload'
    );

    if (!candidate) {
      return res.status(404).json({
        success: false,
        message: 'Candidate not found.',
      });
    }

    if (!USE_MOCK_DATA && !isRoadmapUnlockedForCandidate(candidate)) {
      return res.status(403).json({
        success: false,
        code: 'ROADMAP_LOCKED',
        progressionState: candidate.progressionState || PROGRESSION_STATES.LOCKED,
        requiredThreshold: QUIZ_PASS_THRESHOLD,
        message: `Course recommendations unlock after passing the skill diagnostic quiz (${QUIZ_PASS_THRESHOLD}%+).`,
      });
    }

    const rawSkills = [
      ...new Set([
        ...(candidate.missingSkills || []),
        ...(candidate.needsRevisionSkills || []),
      ]),
    ];
    const skills =
      rawSkills.length > 0
        ? rawSkills
        : [...new Set(candidate.claimedSkills || ['JavaScript', 'React', 'Node.js'])].slice(0, 4);

    const hash = buildContextHash(candidate, { skills: [...skills].sort() });
    if (!forceRefresh) {
      const memCached = coursesResponseCache.get(`${candidateId}:${hash}`);
      if (memCached) {
        return res.status(200).json({
          success: true,
          cached: true,
          contextHash: hash,
          message: 'Course recommendations loaded from cache.',
          data: memCached,
        });
      }
      if (candidate.coursesHash === hash && Array.isArray(candidate.coursesCachedPayload) && candidate.coursesCachedPayload.length > 0) {
        coursesResponseCache.set(`${candidateId}:${hash}`, candidate.coursesCachedPayload);
        return res.status(200).json({
          success: true,
          cached: true,
          contextHash: hash,
          message: 'Course recommendations loaded from saved profile.',
          data: candidate.coursesCachedPayload,
        });
      }
    }

    const recommendations = await getRecommendationsForSkills(skills);
    coursesResponseCache.set(`${candidateId}:${hash}`, recommendations);

    if (!USE_MOCK_DATA) {
      await Candidate.findByIdAndUpdate(candidateId, {
        $set: {
          courses: toCandidateCourses(recommendations),
          coursesHash: hash,
          coursesCachedPayload: recommendations,
        },
      });
    }

    return res.status(200).json({
      success: true,
      cached: false,
      contextHash: hash,
      message: 'Course recommendations retrieved.',
      data: recommendations,
    });
  } catch (error) {
    console.error('Course recommendation failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve course recommendations.',
    });
  }
});

module.exports = router;
