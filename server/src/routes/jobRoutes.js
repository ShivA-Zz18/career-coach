'use strict';

const express = require('express');
const mongoose = require('mongoose');
const NodeCache = require('node-cache');
const Job = require('../models/Job');
const Candidate = require('../models/Candidate');
const { seedJobs } = require('../seed/jobsSeed');
const { verifyAndRankJobs } = require('../services/jobVerifierService');

const router = express.Router();

/** In-memory cache for verified job matches (10 minute TTL, cleared on re-seed). */
const jobMatchCache = new NodeCache({ stdTTL: 600 });

const DAKSHINA_KANNADA_LOCALITIES = ['moodbidri', 'mangalore', 'mangaluru', 'udupi', 'dakshina kannada'];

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
 * Lists verified curated internships and entry-level jobs with Stages 1–4 filtering.
 */
router.get('/', async (req, res, next) => {
  try {
    await seedJobs({ onlyIfEmpty: true });
    const filter = buildJobFilter(req.query);
    const rawJobs = await Job.find(filter).sort({ createdAt: -1 }).lean();

    const { jobs, verificationSummary } = verifyAndRankJobs(rawJobs);

    return res.status(200).json({
      success: true,
      count: jobs.length,
      verificationSummary,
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
 * Runs the 4-stage anti-spam verification pipeline and ranks listings by verified skills,
 * detected skills, and targetRole relevance.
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

    const candidate = await Candidate.findById(candidateId).lean();
    if (!candidate) {
      return res.status(404).json({
        success: false,
        error: 'Candidate not found.',
      });
    }

    const verifiedSkills = Array.isArray(candidate.verifiedSkills) ? candidate.verifiedSkills : [];
    const claimedSkills = Array.isArray(candidate.claimedSkills) ? candidate.claimedSkills : [];
    const detectedSkills =
      Array.isArray(candidate.detectedSkills) && candidate.detectedSkills.length > 0
        ? candidate.detectedSkills
        : claimedSkills;

    const cacheKey = `match_${candidateId}_${verifiedSkills.join('|')}_${detectedSkills.join('|')}_${JSON.stringify(req.query)}`;
    const cached = jobMatchCache.get(cacheKey);
    if (cached) {
      return res.status(200).json({
        ...cached,
        source: 'cache',
      });
    }

    await seedJobs({ onlyIfEmpty: true });
    const filter = buildJobFilter(req.query);
    const rawJobs = await Job.find(filter).lean();

    const { jobs: rankedJobs, verificationSummary } = verifyAndRankJobs(rawJobs, {
      verifiedSkills,
      detectedSkills,
      targetRole: candidate.targetRole,
      domain: candidate.domain,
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
      detectedSkills,
      count: finalJobs.length,
      internshipsCount: finalJobs.filter((j) => j.opportunityType === 'Internship').length,
      entryLevelCount: finalJobs.filter((j) => j.opportunityType === 'Entry-Level').length,
      verificationSummary: {
        ...verificationSummary,
        verifiedCount: finalJobs.length,
        sparseResults: finalJobs.length > 0 && finalJobs.length < 3,
        emptyResults: finalJobs.length === 0,
      },
      jobs: finalJobs,
    };

    jobMatchCache.set(cacheKey, payload);
    return res.status(200).json(payload);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
