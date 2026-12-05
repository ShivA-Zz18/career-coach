'use strict';

const express = require('express');
const Candidate = require('../models/Candidate');
const { PROGRESSION_STATES } = require('../config/constants');
const Job = require('../models/Job');
const { CURATED_JOBS } = require('../seed/jobsSeed');
const { uploadResumePdf, cleanupFile } = require('../middleware/uploadMiddleware');
const {
  cleanBufferText,
  extractResumeTextFromBuffer,
  extractResumeTextFromFile,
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
 * Accepts a resume file (.pdf, .docx, .txt, .md) OR manually pasted `resumeText`,
 * extracts structured profile/skills/experienceLevel, initializes progression state
 * (`RESUME_ANALYZED`), and creates a Candidate record.
 */
router.post('/scan', uploadResumePdf, async (req, res, next) => {
  const uploadedFile = req.file;

  try {
    const pastedText = cleanBufferText(req.body?.resumeText || '');
    if (!uploadedFile && pastedText.length < 20) {
      return res.status(400).json({
        success: false,
        error: 'Upload a resume file (.pdf, .docx, .txt) or paste at least 20 characters of resume text.',
      });
    }

    const targetRole = (req.body?.targetRole || '').trim();
    if (!targetRole) {
      await cleanupFile(uploadedFile?.path);
      return res.status(400).json({
        success: false,
        error: 'targetRole is required.',
      });
    }

    const interests = parseInterests(req.body?.interests);
    const requestedDomain = (req.body?.domain || '').trim();
    const location = (req.body?.location || 'India').trim();

    let resumeText = pastedText;
    let pageCount = 1;
    if (uploadedFile) {
      const extracted = uploadedFile.buffer
        ? await extractResumeTextFromBuffer(uploadedFile.buffer, uploadedFile.originalname)
        : await extractResumeTextFromFile(uploadedFile.path, uploadedFile.originalname);
      resumeText = extracted.text;
      pageCount = extracted.pageCount;
    }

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

    const candidate = await Candidate.create({
      name: (req.body?.name || '').trim() || profile.name,
      email: (req.body?.email || '').trim().toLowerCase() || profile.email,
      targetRole,
      domain: profile.domain,
      experienceLevel: profile.experienceLevel,
      interests,
      location,
      resumeText,
      resumeFileName: uploadedFile ? uploadedFile.originalname : 'Manual Resume Paste',
      resumeUrl: '',
      resumeAnalyzed: true,
      quizPassed: false,
      progressionState: PROGRESSION_STATES.RESUME_ANALYZED,
      extractedProfile: {
        education: profile.education,
        projects: profile.projects,
        experience: profile.experience,
        skills: profile.claimedSkills,
      },
      detectedSkills: profile.claimedSkills,
      skillGaps: requiredSkillsAnalysis.missingSkills,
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
      progression: {
        state: PROGRESSION_STATES.RESUME_ANALYZED,
        resumeAnalyzed: true,
        quizPassed: false,
      },
      requiredSkillsAnalysis,
      extractedProfile: {
        name: candidate.name,
        email: candidate.email,
        targetRole: candidate.targetRole,
        domain: candidate.domain,
        experienceLevel: candidate.experienceLevel,
        interests: candidate.interests,
        location: candidate.location,
        education: profile.education,
        projects: profile.projects,
        experience: profile.experience,
        claimedSkills: profile.claimedSkills,
        detectedSkills: profile.claimedSkills,
        skillGaps: requiredSkillsAnalysis.missingSkills,
      },
      candidate,
    });
  } catch (err) {
    await cleanupFile(uploadedFile?.path);
    return next(err);
  }
});

module.exports = router;
