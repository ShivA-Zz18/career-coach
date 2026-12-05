'use strict';

const express = require('express');
const mongoose = require('mongoose');
const { validateBody } = require('../middleware/validateMiddleware');
const { generateDiagnostic, evaluateDiagnostic } = require('../services/diagnosticService');

const router = express.Router();

/**
 * POST /api/diagnostic/generate
 * Generates (or returns active) 10-MCQ 3-pillar assessment for a candidate.
 */
router.post('/generate', validateBody(['candidateId']), async (req, res, next) => {
  try {
    const { candidateId, regenerate } = req.body;
    if (!mongoose.Types.ObjectId.isValid(candidateId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid candidateId format.',
      });
    }

    const result = await generateDiagnostic(candidateId, {
      regenerate: Boolean(regenerate),
    });

    return res.status(201).json({
      success: true,
      ...result,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/diagnostic/evaluate
 * Grades the 10 answers, computes pillar & readiness scores, and classifies skills.
 */
router.post('/evaluate', validateBody(['candidateId', 'answers']), async (req, res, next) => {
  try {
    const { candidateId, assessmentId, answers } = req.body;
    if (!mongoose.Types.ObjectId.isValid(candidateId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid candidateId format.',
      });
    }
    if (assessmentId && !mongoose.Types.ObjectId.isValid(assessmentId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid assessmentId format.',
      });
    }

    const result = await evaluateDiagnostic({ candidateId, assessmentId, answers });

    return res.status(200).json({
      success: true,
      result,
      ...result,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
