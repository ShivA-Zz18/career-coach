'use strict';

const path = require('path');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const documentRoutes = require('./routes/documentRoutes');
const jobRoutes = require('./routes/jobRoutes');

const app = express();

const allowedOrigins = [
  process.env.CLIENT_URL,
  'http://localhost:5173',
  'http://localhost:3000',
].filter(Boolean);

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
app.use('/uploads', express.static(path.resolve(__dirname, '../uploads')));

/**
 * Safely mounts team routes that may still be empty placeholder files on `main`
 * until Members 2, 3, and 4 merge their branches.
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

app.use('/api/documents', documentRoutes);
app.use('/api/jobs', jobRoutes);

const mountedModules = {
  documents: true,
  jobs: true,
  candidates: mountOptionalRoute('/api/candidates', './routes/candidateRoutes'),
  diagnostic: mountOptionalRoute('/api/diagnostic', './routes/diagnosticRoutes'),
  roadmap: mountOptionalRoute('/api/roadmap', './routes/roadmapRoutes'),
};

app.get('/api/health', (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(200).json({
    success: true,
    name: 'CareerBridge AI (career-coach) API',
    database: dbReady ? 'connected' : 'disconnected',
    geminiConfigured: Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'your_gemini_api_key_here'
    ),
    mountedModules,
    timestamp: new Date().toISOString(),
  });
});

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: 'Route not found.',
  });
});

app.use((err, _req, res, _next) => {
  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      error: `Invalid ${err.path || 'ID'} format.`,
    });
  }

  if (err.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      error: err.message,
    });
  }

  const statusCode = err.status || 500;
  if (statusCode >= 500) {
    console.error('Server Error:', err);
  }

  return res.status(statusCode).json({
    success: false,
    error: err.message || 'Internal Server Error',
  });
});

module.exports = app;
