'use strict';

const { KEY_COOLDOWN_MS } = require('../config/constants');

const PLACEHOLDER_PATTERNS = [
  /^your_/i,
  /replace_me/i,
  /^changeme$/i,
  /^test_?key$/i,
  /^placeholder/i,
];

function isPlaceholderKey(key) {
  const cleaned = String(key || '').trim();
  if (!cleaned || cleaned.length < 8) return true;
  return PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(cleaned));
}

/**
 * Masks an API key safely for logs and health diagnostics (e.g., `AIza...9xQp`).
 * @param {string} key
 * @returns {string}
 */
function maskApiKey(key) {
  const cleaned = String(key || '').trim();
  if (!cleaned) return '***';
  if (cleaned.length <= 8) return `${cleaned.slice(0, 2)}...${cleaned.slice(-2)}`;
  return `${cleaned.slice(0, 4)}...${cleaned.slice(-4)}`;
}

/**
 * Loads API keys for a provider prefix (`GEMINI`, `YOUTUBE`, etc.) supporting:
 * - Indexed vars: `${PREFIX}_API_KEY_1`, `${PREFIX}_API_KEY_2`, ... (underscore before index optional)
 * - Comma-separated list: `${PREFIX}_API_KEYS=k1,k2,k3`
 * - Legacy single var: `${PREFIX}_API_KEY`
 * @param {string} provider
 * @param {Record<string, string | undefined>} [envSource=process.env]
 * @returns {string[]}
 */
function loadKeysFromEnv(provider, envSource = process.env) {
  const prefix = String(provider || '').trim().toUpperCase();
  const collected = [];

  // 1. Indexed env vars in numeric order
  const indexedRegex = new RegExp(`^${prefix}_API_KEY_?(\\d+)$`);
  const indexedEntries = Object.keys(envSource)
    .map((envKey) => {
      const match = envKey.match(indexedRegex);
      return match ? { index: Number(match[1]), envKey } : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.index - b.index);

  for (const entry of indexedEntries) {
    collected.push(envSource[entry.envKey]);
  }

  // 2. Comma-separated env list
  const listRaw = envSource[`${prefix}_API_KEYS`];
  if (typeof listRaw === 'string' && listRaw.trim()) {
    for (const part of listRaw.split(',')) {
      collected.push(part);
    }
  }

  // 3. Backward-compatible single-key variable
  const singleRaw = envSource[`${prefix}_API_KEY`];
  if (singleRaw) {
    collected.push(singleRaw);
  }

  const seen = new Set();
  const validKeys = [];
  for (const raw of collected) {
    const cleaned = String(raw || '').trim();
    if (isPlaceholderKey(cleaned) || seen.has(cleaned)) continue;
    seen.add(cleaned);
    validKeys.push(cleaned);
  }

  return validKeys;
}

/**
 * Extracts HTTP status code from SDK/fetch/axios errors where present.
 * @param {unknown} err
 * @returns {number | null}
 */
function extractHttpStatus(err) {
  if (!err || typeof err !== 'object') return null;
  const direct = Number(err.status || err.statusCode || err.response?.status);
  if (Number.isInteger(direct) && direct >= 100 && direct <= 599) return direct;

  const msg = String(err.message || '');
  const bracketMatch = msg.match(/\[(\d{3})\s+[^\]]+\]/) || msg.match(/\((\d{3})\)/) || msg.match(/status[:\s]+(\d{3})/i);
  if (bracketMatch) {
    const code = Number(bracketMatch[1]);
    if (code >= 100 && code <= 599) return code;
  }
  return null;
}

function classifyFailure(err) {
  const status = extractHttpStatus(err);
  const msg = String(err?.message || '').toLowerCase();
  const code = String(err?.code || '').toUpperCase();

  // Invalid Google API key sometimes surfaces as HTTP 400 with API_KEY_INVALID
  const isInvalidApiKey400 =
    status === 400 &&
    (msg.includes('api_key_invalid') ||
      msg.includes('api key not valid') ||
      msg.includes('api key expired'));

  if (status === 401 || status === 403 || isInvalidApiKey400) {
    return { action: 'disable', retryable: true, status: status || 401, reason: 'invalid_or_unauthorized_key' };
  }

  // Malformed client payload 400 must not waste retries across other keys
  if (status === 400) {
    return { action: 'abort', retryable: false, status: 400, reason: 'bad_request_payload' };
  }

  if ([429, 500, 502, 503, 504].includes(status)) {
    return { action: 'cooldown', retryable: true, status, reason: `http_${status}` };
  }

  const isNetworkOrTimeout =
    err?.name === 'AbortError' ||
    err?.name === 'TimeoutError' ||
    ['ECONNRESET', 'ETIMEDOUT', 'ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN'].includes(code) ||
    msg.includes('fetch failed') ||
    msg.includes('timed out') ||
    msg.includes('timeout') ||
    msg.includes('network');

  if (isNetworkOrTimeout) {
    return { action: 'cooldown', retryable: true, status: status || 504, reason: 'network_or_timeout' };
  }

  return { action: 'cooldown', retryable: true, status: status || 500, reason: 'unexpected_error' };
}

/**
 * Reusable provider-agnostic API key manager with round-robin selection,
 * temporary cooldowns (429/5xx/timeouts), session disables (401/403), and masked logging.
 */
class ApiKeyManager {
  constructor(provider, { cooldownMs = KEY_COOLDOWN_MS, logger = console } = {}) {
    this.provider = String(provider || '').trim().toUpperCase();
    this.cooldownMs = cooldownMs;
    this.logger = logger;
    this.pointer = 0;
    this.keyEntries = [];
    this.reload();
  }

  /**
   * Reloads configured keys from environment variables while clearing stale state.
   */
  reload(envSource = process.env) {
    const keys = loadKeysFromEnv(this.provider, envSource);
    const previousState = new Map(this.keyEntries.map((entry) => [entry.key, entry]));

    this.keyEntries = keys.map((key, idx) => {
      const existing = previousState.get(key);
      return {
        label: `${this.provider}_KEY_${idx + 1}`,
        key,
        masked: maskApiKey(key),
        disabled: existing ? existing.disabled : false,
        cooldownUntil: existing ? existing.cooldownUntil : 0,
        lastReason: existing ? existing.lastReason : null,
      };
    });

    if (this.pointer >= this.keyEntries.length) {
      this.pointer = 0;
    }
    return this.keyEntries.length;
  }

  /**
   * Resets all disabled/cooldown flags (primarily for deterministic testing).
   */
  resetHealth() {
    this.pointer = 0;
    for (const entry of this.keyEntries) {
      entry.disabled = false;
      entry.cooldownUntil = 0;
      entry.lastReason = null;
    }
  }

  /**
   * Picks healthy keys in round-robin order starting from the current cursor.
   * @returns {Array<object>}
   */
  getHealthyCandidates(now = Date.now()) {
    const total = this.keyEntries.length;
    if (total === 0) return [];

    const ordered = [];
    for (let offset = 0; offset < total; offset++) {
      const idx = (this.pointer + offset) % total;
      const entry = this.keyEntries[idx];
      if (!entry.disabled && entry.cooldownUntil <= now) {
        ordered.push({ entry, idx });
      }
    }
    return ordered;
  }

  markFailed(entry, classification, err) {
    entry.lastReason = classification.reason;
    if (classification.action === 'disable') {
      entry.disabled = true;
      this.logger.warn(
        `[ApiKeyManager:${this.provider}] Disabled ${entry.label} (${entry.masked}) due to ${classification.reason}: ${err?.message || 'unauthorized'}`
      );
      return;
    }

    if (classification.action === 'cooldown') {
      entry.cooldownUntil = Date.now() + this.cooldownMs;
      const secs = Math.round(this.cooldownMs / 1000);
      this.logger.warn(
        `[ApiKeyManager:${this.provider}] Cooling down ${entry.label} (${entry.masked}) for ${secs}s (${classification.reason})`
      );
    }
  }

  /**
   * Executes an async operation `(apiKey, meta) => Promise<T>`, automatically failing
   * over across healthy keys on rate limits, auth failures, 5xx errors, or timeouts.
   * Does not waste retries on 400 bad-request payload errors.
   */
  async execute(operationFn) {
    if (this.keyEntries.length === 0) {
      this.reload();
    }

    if (this.keyEntries.length === 0) {
      const err = new Error(`${this.provider} API key is not configured.`);
      err.status = 503;
      err.code = 'NO_API_KEYS_CONFIGURED';
      throw err;
    }

    const candidates = this.getHealthyCandidates();
    if (candidates.length === 0) {
      const anyCooling = this.keyEntries.some((entry) => !entry.disabled);
      const err = new Error(
        anyCooling
          ? `All ${this.provider} API keys are temporarily cooling down after rate limits or service errors. Please retry in a moment.`
          : `All configured ${this.provider} API keys failed authentication (401/403). Please verify your server environment keys.`
      );
      err.status = 503;
      err.code = 'ALL_KEYS_EXHAUSTED';
      throw err;
    }

    // Advance pointer once so concurrent/consecutive calls distribute evenly across healthy keys
    this.pointer = (candidates[0].idx + 1) % this.keyEntries.length;

    let lastError = null;
    for (const { entry } of candidates) {
      try {
        return await operationFn(entry.key, {
          label: entry.label,
          masked: entry.masked,
        });
      } catch (err) {
        lastError = err;
        const classification = classifyFailure(err);

        if (!classification.retryable) {
          err.status = err.status || 400;
          err.isBadRequest = true;
          throw err;
        }

        this.markFailed(entry, classification, err);
      }
    }

    const exhaustedErr = new Error(
      `All configured ${this.provider} API keys are currently unavailable. Last error: ${lastError?.message || 'Service unavailable'}`
    );
    exhaustedErr.status = 503;
    exhaustedErr.code = 'ALL_KEYS_EXHAUSTED';
    exhaustedErr.cause = lastError;
    throw exhaustedErr;
  }

  getHealthSummary(now = Date.now()) {
    const keys = this.keyEntries.map((entry) => {
      let status = 'healthy';
      if (entry.disabled) status = 'disabled';
      else if (entry.cooldownUntil > now) status = 'cooldown';
      return {
        label: entry.label,
        masked: entry.masked,
        status,
        cooldownRemainingSec:
          status === 'cooldown' ? Math.ceil((entry.cooldownUntil - now) / 1000) : 0,
      };
    });

    return {
      provider: this.provider,
      totalKeys: keys.length,
      healthyKeys: keys.filter((k) => k.status === 'healthy').length,
      cooldownKeys: keys.filter((k) => k.status === 'cooldown').length,
      disabledKeys: keys.filter((k) => k.status === 'disabled').length,
      keys,
    };
  }
}

const managerRegistry = new Map();

/**
 * Returns the cached ApiKeyManager singleton for a provider (e.g., `GEMINI`, `YOUTUBE`).
 * @param {string} provider
 * @param {object} [options]
 * @returns {ApiKeyManager}
 */
function getApiKeyManager(provider, options) {
  const key = String(provider || '').trim().toUpperCase();
  if (!managerRegistry.has(key)) {
    managerRegistry.set(key, new ApiKeyManager(key, options));
  }
  return managerRegistry.get(key);
}

module.exports = {
  ApiKeyManager,
  getApiKeyManager,
  maskApiKey,
  loadKeysFromEnv,
  extractHttpStatus,
};
