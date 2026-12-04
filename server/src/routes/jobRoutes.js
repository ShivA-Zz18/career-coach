'use strict';

const express = require('express');
const mongoose = require('mongoose');
const NodeCache = require('node-cache');
const Job = require('../models/Job');
const { getCandidateModel } = require('../config/db');
const { seedJobs } = require('../seed/jobsSeed');

const router = express.Router();

/** In-memory cache for job matches (10 minute TTL, cleared on re-seed). */
const jobMatchCache = new NodeCache({ stdTTL: 600 });

const SKILL_ALIASES = {
  js: 'javascript',
  es6: 'javascript',
  ts: 'typescript',
  reactjs: 'react',
  'react.js': 'react',
  nextjs: 'next.js',
  nodejs: 'node.js',
  node: 'node.js',
  expressjs: 'express.js',
  express: 'express.js',
  mongo: 'mongodb',
  mongoose: 'mongodb',
  postgres: 'postgresql',
  tailwind: 'tailwind css',
  tailwindcss: 'tailwind css',
  html5: 'html',
  css3: 'css',
  k8s: 'kubernetes',
  ml: 'machine learning',
  sklearn: 'machine learning',
  'scikit-learn': 'machine learning',
  dsa: 'data structures & algorithms',
  'data structures': 'data structures & algorithms',
  rest: 'rest apis',
  restful: 'rest apis',
  'rest api': 'rest apis',
  powerbi: 'power bi',
  'cyber security': 'cybersecurity',
};

const DAKSHINA_KANNADA_LOCALITIES = ['moodbidri', 'mangalore', 'mangaluru', 'udupi', 'dakshina kannada'];

const normalizeSkill = (skill) => {
  const cleaned = String(skill || '').trim().toLowerCase();
  return SKILL_ALIASES[cleaned] || cleaned;
};

/**
 * Computes percentage match (0-100) between a skill set and a job's required & preferred skills.
 */
const calculateSkillMatch = (candidateSkills, job) => {
  const normalizedSet = new Set((candidateSkills || []).map(normalizeSkill).filter(Boolean));
  const required = job.requiredSkills || [];
  const preferred = job.preferredSkills || [];

  const matchedRequired = required.filter((skill) => normalizedSet.has(normalizeSkill(skill)));
  const missingRequired = required.filter((skill) => !normalizedSet.has(normalizeSkill(skill)));
  const matchedPreferred = preferred.filter((skill) => normalizedSet.has(normalizeSkill(skill)));

  if (normalizedSet.size === 0 || required.length === 0) {
    return {
      percentage: 0,
      matchedSkills: [],
      missingSkills: required,
    };
  }

  const requiredRatio = matchedRequired.length / required.length;
  const preferredRatio = preferred.length > 0 ? matchedPreferred.length / preferred.length : 0;
  const weightedScore =
    preferred.length > 0 ? requiredRatio * 80 + preferredRatio * 20 : requiredRatio * 100;

  return {
    percentage: Math.round(weightedScore),
    matchedSkills: [...matchedRequired, ...matchedPreferred],
    missingSkills: missingRequired,
  };
};

/**
 * Builds a MongoDB query from optional job search filters.
 */
const buildJobFilter = (query) => {
  const filter = { isActive: true };

  if (query.opportunityType && ['Internship', 'Entry-Level'].includes(query.opportunityType)) {
    filter.opportunityType = query.opportunityType;
  }

  if (query.domain) {
    filter.domain = query.domain;
  }

  if (query.workMode && ['On-site', 'Hybrid', 'Remote'].includes(query.workMode)) {
    filter.workMode = query.workMode;
  }

  if (query.locationScope && ['Local', 'Nearby', 'Across India', 'Remote'].includes(query.locationScope)) {
    filter.locationScope = query.locationScope;
  }

  if (query.location && query.location.trim()) {
    const rawLoc = query.location.trim();
    const locPattern = DAKSHINA_KANNADA_LOCALITIES.includes(rawLoc.toLowerCase())
      ? 'Mangaluru|Mangalore|Udupi|Karnataka'
      : rawLoc.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.location = { $regex: locPattern, $options: 'i' };
  }

  if (query.search && query.search.trim()) {
    const safeSearch = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { title: { $regex: safeSearch, $options: 'i' } },
      { company: { $regex: safeSearch, $options: 'i' } },
      { description: { $regex: safeSearch, $options: 'i' } },
      { requiredSkills: { $regex: safeSearch, $options: 'i' } },
    ];
  }

  return filter;
};

/**
 * GET /api/jobs
 * Lists curated internships and entry-level jobs with optional filters.
 */
router.get('/', async (req, res, next) => {
  try {
    await seedJobs({ onlyIfEmpty: true });
    const filter = buildJobFilter(req.query);
    const jobs = await Job.find(filter).sort({ createdAt: -1 }).lean();

    return res.status(200).json({
      success: true,
      count: jobs.length,
      jobs,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/jobs/seed
 * Idempotently seeds/refreshes the 20 curated jobs and clears cached match results.
 */
router.post('/seed', async (_req, res, next) => {
  try {
    const result = await seedJobs({ onlyIfEmpty: false });
    jobMatchCache.flushAll();
    return res.status(200).json({
      success: true,
      message: 'Curated jobs seeded successfully.',
      count: result.count,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/jobs/match/:candidateId
 * Ranks curated internships & entry-level jobs by % Match against `verifiedSkills`
 * (also returns `claimedMatchPercentage` as a secondary signal when verifiedSkills is empty).
 */
router.get('/match/:candidateId', async (req, res, next) => {
  try {
    const { candidateId } = req.params;
    if (!mongoose.isValidObjectId(candidateId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid candidateId format.',
      });
    }

    const cacheKey = `match_${candidateId}_${JSON.stringify(req.query)}`;
    const cached = jobMatchCache.get(cacheKey);
    if (cached) {
      return res.status(200).json({
        ...cached,
        source: 'cache',
      });
    }

    const Candidate = getCandidateModel();
    const candidate = await Candidate.findById(candidateId).lean();
    if (!candidate) {
      return res.status(404).json({
        success: false,
        error: 'Candidate not found.',
      });
    }

    await seedJobs({ onlyIfEmpty: true });
    const filter = buildJobFilter(req.query);
    const jobs = await Job.find(filter).lean();

    const verifiedSkills = Array.isArray(candidate.verifiedSkills) ? candidate.verifiedSkills : [];
    const claimedSkills = Array.isArray(candidate.claimedSkills) ? candidate.claimedSkills : [];

    const rankedJobs = jobs.map((job) => {
      const verifiedMatch = calculateSkillMatch(verifiedSkills, job);
      const claimedMatch = calculateSkillMatch(claimedSkills, job);
      const domainMatch =
        candidate.domain && job.domain.toLowerCase() === candidate.domain.toLowerCase();

      return {
        ...job,
        matchPercentage: verifiedMatch.percentage,
        claimedMatchPercentage: claimedMatch.percentage,
        matchedSkills: verifiedMatch.matchedSkills,
        missingRequiredSkills: verifiedMatch.missingSkills,
        domainMatch,
      };
    });

    rankedJobs.sort((a, b) => {
      if (b.matchPercentage !== a.matchPercentage) {
        return b.matchPercentage - a.matchPercentage;
      }
      if (b.claimedMatchPercentage !== a.claimedMatchPercentage) {
        return b.claimedMatchPercentage - a.claimedMatchPercentage;
      }
      return Number(b.domainMatch) - Number(a.domainMatch);
    });

    const limit = Number.parseInt(req.query.limit, 10);
    const finalJobs = Number.isFinite(limit) && limit > 0 ? rankedJobs.slice(0, limit) : rankedJobs;

    const payload = {
      success: true,
      source: 'db',
      candidateId,
      targetRole: candidate.targetRole,
      domain: candidate.domain,
      matchBasis: 'verifiedSkills',
      verifiedSkills,
      claimedSkills,
      count: finalJobs.length,
      internshipsCount: finalJobs.filter((j) => j.opportunityType === 'Internship').length,
      entryLevelCount: finalJobs.filter((j) => j.opportunityType === 'Entry-Level').length,
      jobs: finalJobs,
    };

    jobMatchCache.set(cacheKey, payload);
    return res.status(200).json(payload);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
