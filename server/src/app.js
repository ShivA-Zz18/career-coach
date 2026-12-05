'use strict';

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const { QUIZ_PASS_THRESHOLD } = require('./config/constants');
const { getApiKeyManager } = require('./services/apiKeyManager');
const { notFound, errorHandler } = require('./middleware/validateMiddleware');
const documentRoutes = require('./routes/documentRoutes');
const jobRoutes = require('./routes/jobRoutes');

const app = express();

const envOrigins = String(process.env.CLIENT_URL || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const allowedOrigins = Array.from(
  new Set([
    ...envOrigins,
    'http://localhost:5173',
    'http://localhost:3000',
  ])
);

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

/**
 * Safely mounts route modules so partial checkouts or branch work stay non-blocking.
 */
const mountOptionalRoute = (basePath, relativeModulePath) => {
  try {
    const routeModule = require(relativeModulePath);
    if (typeof routeModule === 'function') {
      app.use(basePath, routeModule);
      return true;
    }
  } catch (err) {
    console.warn(`Skipped mounting ${basePath} (${err.message})`);
  }
  return false;
};

const mountedModules = {
  documents: true,
  jobs: true,
  candidates: false,
  diagnostic: false,
  roadmap: false,
  chat: false,
};

app.get('/api/health', (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  const geminiHealth = getApiKeyManager('GEMINI').getHealthSummary();
  const youtubeHealth = getApiKeyManager('YOUTUBE').getHealthSummary();

  res.status(200).json({
    success: true,
    name: 'CareerBridge AI (career-coach) API',
    database: dbReady ? 'connected' : 'disconnected',
    geminiConfigured: geminiHealth.totalKeys > 0,
    quizPassThreshold: QUIZ_PASS_THRESHOLD,
    keyHealth: {
      gemini: geminiHealth,
      youtube: youtubeHealth,
    },
    mountedModules,
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/documents', documentRoutes);
app.use('/api/jobs', jobRoutes);

mountedModules.candidates = mountOptionalRoute('/api/candidates', './routes/candidateRoutes');
mountedModules.diagnostic = mountOptionalRoute('/api/diagnostic', './routes/diagnosticRoutes');
mountedModules.roadmap = mountOptionalRoute('/api', './routes/roadmapRoutes');
mountedModules.chat = mountOptionalRoute('/api/chat', './routes/chatRoutes');

app.use(notFound);
app.use(errorHandler);

module.exports = app;
