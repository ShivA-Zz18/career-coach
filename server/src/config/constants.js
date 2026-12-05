'use strict';

/**
 * Central application constants for CareerBridge AI progression, quiz gating,
 * API key failover cooldowns, and request timeouts.
 */

const rawThreshold = Number(process.env.QUIZ_PASS_THRESHOLD);
const QUIZ_PASS_THRESHOLD =
  Number.isFinite(rawThreshold) && rawThreshold >= 1 && rawThreshold <= 100
    ? Math.round(rawThreshold)
    : 60;

const PROGRESSION_STATES = Object.freeze({
  LOCKED: 'LOCKED',
  RESUME_ANALYZED: 'RESUME_ANALYZED',
  QUIZ_PASSED: 'QUIZ_PASSED',
  ROADMAP_UNLOCKED: 'QUIZ_PASSED',
});

const KEY_COOLDOWN_MS = Number(process.env.API_KEY_COOLDOWN_MS) || 60 * 1000;
const AI_REQUEST_TIMEOUT_MS = Number(process.env.AI_REQUEST_TIMEOUT_MS) || 25 * 1000;
const DEFAULT_GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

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

/**
 * Normalizes a skill string into its canonical lowercase token.
 * @param {unknown} skill
 * @returns {string}
 */
function normalizeSkill(skill) {
  const cleaned = String(skill || '').trim().toLowerCase();
  return SKILL_ALIASES[cleaned] || cleaned;
}

module.exports = {
  QUIZ_PASS_THRESHOLD,
  PROGRESSION_STATES,
  KEY_COOLDOWN_MS,
  AI_REQUEST_TIMEOUT_MS,
  DEFAULT_GEMINI_MODEL,
  SKILL_ALIASES,
  normalizeSkill,
};
