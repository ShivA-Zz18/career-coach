'use strict';

const express = require('express');
const { getCandidateModel } = require('../config/db');
const Job = require('../models/Job');
const { CURATED_JOBS } = require('../seed/jobsSeed');
const { uploadResumePdf, cleanupFile } = require('../middleware/uploadMiddleware');
const {
  extractPdfText,
  extractResumeProfile,
  analyzeRequiredSkillsForRole,
} = require('../services/pdfScannerService');

const router = express.Router();

/**
 * Parses `interests` from array, JSON string, or comma-separated string.
 * @param {unknown} rawInterests
 * @returns {string[]}
 */
const parseInterests = (rawInterests) => {
  if (!rawInterests) return [];
  if (Array.isArray(rawInterests)) {
    return rawInterests.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof rawInterests === 'string') {
    const trimmed = rawInterests.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.map((item) => String(item).trim()).filter(Boolean);
        }
      } catch {
        // Fall through to comma splitting
      }
    }
    return trimmed
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
};

/**
 * POST /api/documents/scan
 * Accepts PDF resume + targetRole + interests (+ optional name, email, domain, location),
 * extracts text via `pdf-parse`, extracts structured profile/skills, and creates a Candidate record.
 */
router.post('/scan', uploadResumePdf, async (req, res, next) => {
  const uploadedFile = req.file;

  try {
    if (!uploadedFile) {
      return res.status(400).json({
        success: false,
        error: 'Resume PDF file is required (form field: "resume").',
      });
    }

    const targetRole = (req.body.targetRole || '').trim();
    if (!targetRole) {
      await cleanupFile(uploadedFile.path);
      return res.status(400).json({
        success: false,
        error: 'targetRole is required.',
      });
    }

    const interests = parseInterests(req.body.interests);
    const requestedDomain = (req.body.domain || '').trim();
    const location = (req.body.location || 'India').trim();

    const { text: resumeText, pageCount } = await extractPdfText(uploadedFile.path);
    const profile = await extractResumeProfile(resumeText, {
      targetRole,
      domain: requestedDomain,
      interests,
    });

    const dbJobs = await Job.find({ isActive: true }).lean().catch(() => []);
    const jobsCorpus = dbJobs.length > 0 ? dbJobs : CURATED_JOBS;
    const requiredSkillsAnalysis = analyzeRequiredSkillsForRole(
      profile.claimedSkills,
      targetRole,
      profile.domain,
      jobsCorpus
    );

    const Candidate = getCandidateModel();
    const candidate = await Candidate.create({
      name: (req.body.name || '').trim() || profile.name,
      email: (req.body.email || '').trim().toLowerCase() || profile.email,
      targetRole,
      domain: profile.domain,
      interests,
      location,
      resumeText,
      resumeFileName: uploadedFile.originalname,
      resumeUrl: `/uploads/${uploadedFile.filename}`,
      extractedProfile: {
        education: profile.education,
        projects: profile.projects,
        experience: profile.experience,
        skills: profile.claimedSkills,
      },
      claimedSkills: profile.claimedSkills,
      verifiedSkills: [],
      needsRevisionSkills: [],
      missingSkills: requiredSkillsAnalysis.missingSkills,
      requiredSkillsAnalysis,
    });

    return res.status(201).json({
      success: true,
      candidateId: candidate._id,
      pageCount,
      extractionMethod: profile.extractionMethod,
      requiredSkillsAnalysis,
      extractedProfile: {
        name: candidate.name,
        email: candidate.email,
        targetRole: candidate.targetRole,
        domain: candidate.domain,
        interests: candidate.interests,
        location: candidate.location,
        education: profile.education,
        projects: profile.projects,
        experience: profile.experience,
        claimedSkills: profile.claimedSkills,
      },
      candidate,
    });
  } catch (err) {
    await cleanupFile(uploadedFile?.path);
    return next(err);
  }
});

module.exports = router;
