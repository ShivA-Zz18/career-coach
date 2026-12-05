'use strict';

const express = require('express');
const { answerStudentQuery } = require('../services/mentorChatService');

const router = express.Router();

/**
 * POST /api/chat
 * Handles Student Mentor Chatbot queries with server-side context injection & ApiKeyManager failover.
 */
router.post('/', async (req, res, next) => {
  try {
    const { candidateId, message, history, clientContext } = req.body || {};

    if (typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Message cannot be empty.',
      });
    }

    const result = await answerStudentQuery({
      candidateId,
      message: message.trim(),
      history: Array.isArray(history) ? history : [],
      clientContext: clientContext && typeof clientContext === 'object' ? clientContext : {},
    });

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
