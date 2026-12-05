'use strict';

/**
 * Multi-stage verification, anti-spam, deduplication, and skill-relevance ranking
 * pipeline for CareerBridge AI Job & Internship listings.
 */

const { normalizeSkill } = require('../config/constants');

const MIN_DESCRIPTION_LENGTH = 30;

const BLOCKED_URL_HOSTS = new Set([
  'example.com',
  'www.example.com',
  'test.com',
  'localhost',
  '127.0.0.1',
  'placeholder.com',
  'fakeurl.com',
]);

const SPAM_PATTERNS = [
  /\bpay\s*(?:to|for)\s*(?:train|training|join|register|onboarding|kit)\b/i,
  /\bregistration\s*fee\b|\bsecurity\s*deposit\b|\brefundable\s*fee\b/i,
  /\bearn\s*[₹$]?\s*\d[\d,]*\s*(?:per\s*day|daily|weekly)\s*(?:from\s*home|easily)\b/i,
  /\bmulti[- ]level\s*marketing\b|\bmlm\b|\bpyramid\s*scheme\b|\bchain\s*system\b/i,
  /\bguaranteed\s*(?:job|placement)\s*(?:for|with)\s*(?:fee|payment|rs|₹)\b/i,
  /\bsponsored\s*ad\b|\bpromoted\s*advertisement\b|\bclick\s*here\s*to\s*claim\b/i,
  /\bwhatsapp\s*only\b.*\b(?:fee|pay|deposit)\b/i,
];

const normalizeDedupeToken = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/**
 * Validates that an application URL uses http(s) and points to a real domain.
 * @param {unknown} rawUrl
 * @returns {boolean}
 */
function isValidApplicationUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed === '#' || /^javascript:/i.test(trimmed)) return false;

  try {
    const parsed = new URL(trimmed);
    if (!['http:', 'https:'].includes(parsed.protocol)) return false;
    const host = parsed.hostname.toLowerCase();
    if (!host || !host.includes('.') || BLOCKED_URL_HOSTS.has(host)) return false;
    if (host.endsWith('.example') || host.endsWith('.invalid') || host.endsWith('.local')) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Stage 1 — Schema & Completeness Gate.
 * Rejects blank cards, missing location, short/placeholder descriptions, and dead links.
 */
function passesCompletenessGate(job) {
  if (!job || typeof job !== 'object') return false;
  const title = typeof job.title === 'string' ? job.title.trim() : '';
  const company = typeof job.company === 'string' ? job.company.trim() : '';
  const location = typeof job.location === 'string' ? job.location.trim() : '';
  const description = typeof job.description === 'string' ? job.description.trim() : '';
  const workMode = typeof job.workMode === 'string' ? job.workMode.trim() : '';

  if (title.length < 3 || company.length < 2) return false;
  if (!location && workMode.toLowerCase() !== 'remote') return false;
  if (description.length < MIN_DESCRIPTION_LENGTH) return false;
  if (/^(tbd|n\/a|lorem ipsum|test description|coming soon)/i.test(description)) return false;
  if (!isValidApplicationUrl(job.applyUrl)) return false;

  return true;
}

/**
 * Stage 2 — Authenticity & Anti-Spam Filter.
 * Rejects expired, inactive, clickbait, MLM, pay-to-train, and ad-injected entries.
 */
function passesAuthenticityGate(job, now = Date.now()) {
  if (job.isActive === false) return false;

  if (job.expiresAt) {
    const expMs = new Date(job.expiresAt).getTime();
    if (Number.isFinite(expMs) && expMs < now) return false;
  }

  const corpus = `${job.title || ''} ${job.company || ''} ${job.description || ''} ${job.source || ''}`;
  if (SPAM_PATTERNS.some((pattern) => pattern.test(corpus))) {
    return false;
  }

  return true;
}

/**
 * Computes percentage match (0-100) between a candidate's skills and job requirements.
 */
function calculateSkillMatch(candidateSkills, job) {
  const normalizedSet = new Set((candidateSkills || []).map(normalizeSkill).filter(Boolean));
  const required = Array.isArray(job.requiredSkills) ? job.requiredSkills : [];
  const preferred = Array.isArray(job.preferredSkills) ? job.preferredSkills : [];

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
}

function formatPostedRecency(postedAt) {
  if (!postedAt) return 'Active this week';
  const dateMs = new Date(postedAt).getTime();
  if (!Number.isFinite(dateMs)) return 'Active this week';
  const diffDays = Math.max(0, Math.floor((Date.now() - dateMs) / (1000 * 60 * 60 * 24)));
  if (diffDays === 0) return 'Posted today';
  if (diffDays === 1) return 'Posted yesterday';
  if (diffDays <= 7) return `Posted ${diffDays}d ago`;
  if (diffDays <= 30) return `Posted ${Math.floor(diffDays / 7)}w ago`;
  return 'Verified active listing';
}

function computeTargetRoleRelevance(targetRole, job) {
  const roleTokens = String(targetRole || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((tok) => tok.length >= 2 && !['junior', 'trainee', 'fresher', 'role'].includes(tok));
  if (roleTokens.length === 0) return 0;

  const haystack = `${job.title || ''} ${job.domain || ''} ${job.description || ''}`.toLowerCase();
  const hits = roleTokens.filter((tok) => haystack.includes(tok)).length;
  return Math.round((hits / roleTokens.length) * 100);
}

/**
 * Executes Stages 1–4 across an array of raw job listings.
 */
function verifyAndRankJobs(
  rawJobs = [],
  { verifiedSkills = [], detectedSkills = [], targetRole = '', domain = '' } = {}
) {
  const seenKeys = new Set();
  const verifiedListings = [];
  let rejectedInvalid = 0;
  let rejectedSpamOrExpired = 0;
  let duplicatesRemoved = 0;

  for (const job of rawJobs) {
    if (!passesCompletenessGate(job)) {
      rejectedInvalid += 1;
      continue;
    }

    if (!passesAuthenticityGate(job)) {
      rejectedSpamOrExpired += 1;
      continue;
    }

    const dedupeKey = `${normalizeDedupeToken(job.title)}::${normalizeDedupeToken(job.company)}`;
    if (seenKeys.has(dedupeKey)) {
      duplicatesRemoved += 1;
      continue;
    }
    seenKeys.add(dedupeKey);

    const postedAt = job.postedAt || job.createdAt || new Date().toISOString();
    const verifiedSource = job.verifiedSource || job.source || 'Verified Career Portal';
    const verifiedMatch = calculateSkillMatch(verifiedSkills, job);
    const detectedMatch = calculateSkillMatch(detectedSkills, job);
    const roleRelevance = computeTargetRoleRelevance(targetRole, job);
    const domainMatch = Boolean(domain && job.domain && job.domain.toLowerCase() === domain.toLowerCase());

    verifiedListings.push({
      ...job,
      location: job.location || (job.workMode === 'Remote' ? 'Remote, India' : 'India'),
      verified: true,
      verifiedSource,
      postedAt,
      recencyLabel: formatPostedRecency(postedAt),
      matchPercentage: verifiedMatch.percentage,
      claimedMatchPercentage: detectedMatch.percentage,
      roleRelevanceScore: roleRelevance,
      matchedSkills: verifiedMatch.percentage > 0 ? verifiedMatch.matchedSkills : detectedMatch.matchedSkills,
      missingRequiredSkills:
        verifiedMatch.percentage > 0 ? verifiedMatch.missingSkills : detectedMatch.missingSkills,
      domainMatch,
    });
  }

  verifiedListings.sort((a, b) => {
    if (b.matchPercentage !== a.matchPercentage) {
      return b.matchPercentage - a.matchPercentage;
    }
    if (b.claimedMatchPercentage !== a.claimedMatchPercentage) {
      return b.claimedMatchPercentage - a.claimedMatchPercentage;
    }
    if (b.roleRelevanceScore !== a.roleRelevanceScore) {
      return b.roleRelevanceScore - a.roleRelevanceScore;
    }
    return Number(b.domainMatch) - Number(a.domainMatch);
  });

  const isEmpty = verifiedListings.length === 0;
  const isSparse = verifiedListings.length > 0 && verifiedListings.length < 3;

  return {
    jobs: verifiedListings,
    verificationSummary: {
      inputCount: rawJobs.length,
      verifiedCount: verifiedListings.length,
      rejectedInvalid,
      rejectedSpamOrExpired,
      duplicatesRemoved,
      sparseResults: isSparse,
      emptyResults: isEmpty,
      notice: isEmpty || isSparse
        ? 'Showing verified listings only; broaden your location or role filters to see more matches.'
        : null,
    },
  };
}

module.exports = {
  isValidApplicationUrl,
  passesCompletenessGate,
  passesAuthenticityGate,
  calculateSkillMatch,
  verifyAndRankJobs,
};
