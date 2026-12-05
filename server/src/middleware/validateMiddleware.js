const mongoose = require('mongoose');

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;
const PATCH_ALLOWED_KEYS = ['targetRole', 'interests', 'claimedSkills'];
const MAX_TARGET_ROLE_LENGTH = 100;
const MAX_INTERESTS = 20;
const MAX_INTEREST_LENGTH = 50;
const MAX_SKILLS = 50;
const MAX_SKILL_LENGTH = 60;

/**
 * Checks that a value is a usable plain object (never an array).
 * @param {*} value Value to inspect.
 * @returns {boolean} True for non-null, non-array objects.
 */
function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Checks that a value is a string with visible characters.
 * @param {*} value Value to inspect.
 * @returns {boolean} True for non-empty, non-whitespace strings.
 */
function isPresentValue(value) {
  if (value === undefined || value === null) return false;
  return typeof value !== 'string' || value.trim().length > 0;
}

/**
 * Sends the shared error envelope.
 * @param {import('express').Response} res Express response.
 * @param {number} status HTTP status code.
 * @param {string} message Client-facing message.
 * @returns {import('express').Response} The sent response.
 */
function fail(res, status, message) {
  return res.status(status).json({ success: false, message });
}

/**
 * Builds middleware that validates an ObjectId route parameter.
 * @param {string} [paramName='id'] Name of the route parameter to validate.
 * @returns {import('express').RequestHandler} Validating middleware.
 */
function validateObjectId(paramName = 'id') {
  return function validateObjectIdMiddleware(req, res, next) {
    try {
      const params = isPlainObject(req.params) ? req.params : {};
      const value = params[paramName];
      if (typeof value !== 'string' || !OBJECT_ID_REGEX.test(value) || !mongoose.Types.ObjectId.isValid(value)) {
        return fail(res, 400, `Invalid ${paramName}`);
      }
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

/**
 * Builds middleware that requires a JSON object body and non-empty required fields.
 * @param {string[]} [requiredFields=[]] Field names that must be present and non-empty.
 * @returns {import('express').RequestHandler} Validating middleware.
 */
function validateBody(requiredFields = []) {
  const fields = Array.isArray(requiredFields) ? requiredFields.filter((field) => typeof field === 'string') : [];
  return function validateBodyMiddleware(req, res, next) {
    try {
      const body = req.body;
      if (!isPlainObject(body)) {
        if (fields.length === 0) return fail(res, 400, 'Request body must be a JSON object');
        return fail(res, 400, `Missing or empty fields: ${fields.join(', ')}`);
      }
      const missing = fields.filter((field) => !isPresentValue(body[field]));
      if (missing.length > 0) return fail(res, 400, `Missing or empty fields: ${missing.join(', ')}`);
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

/**
 * Validates and cleans a candidate PATCH body into req.cleanBody.
 * Only targetRole and interests are accepted; anything else is rejected.
 * @param {import('express').Request} req Express request.
 * @param {import('express').Response} res Express response.
 * @param {import('express').NextFunction} next Express next callback.
 * @returns {void}
 */
function validateCandidatePatch(req, res, next) {
  try {
    const body = req.body;
    if (!isPlainObject(body)) {
      return fail(res, 400, 'Request body must be a JSON object');
    }

    const keys = Array.from(new Set([...Object.keys(body), ...Object.getOwnPropertyNames(body)]));
    const disallowed = keys.filter((key) => !PATCH_ALLOWED_KEYS.includes(key));
    if (disallowed.length > 0) {
      return fail(res, 400, `Disallowed fields: ${disallowed.join(', ')}. Only targetRole, interests, and claimedSkills can be updated`);
    }
    if (keys.length === 0) {
      return fail(res, 400, 'At least one of targetRole, interests, or claimedSkills is required');
    }

    const cleanBody = {};

    if (Object.prototype.hasOwnProperty.call(body, 'targetRole')) {
      const targetRole = body.targetRole;
      if (typeof targetRole !== 'string') return fail(res, 400, 'targetRole must be a string');
      const trimmed = targetRole.trim();
      if (!trimmed) return fail(res, 400, 'targetRole cannot be empty');
      if (trimmed.length > MAX_TARGET_ROLE_LENGTH) {
        return fail(res, 400, `targetRole cannot exceed ${MAX_TARGET_ROLE_LENGTH} characters`);
      }
      cleanBody.targetRole = trimmed;
    }

    if (Object.prototype.hasOwnProperty.call(body, 'interests')) {
      const rawInterests = body.interests;
      if (typeof rawInterests !== 'string' && !Array.isArray(rawInterests)) {
        return fail(res, 400, 'interests must be an array of strings or a comma-separated string');
      }
      const rawItems = typeof rawInterests === 'string' ? rawInterests.split(',') : rawInterests;
      // An explicit [] or "" means "clear interests"; whitespace does not count as empty.
      const sentNonEmptyValue = rawInterests.length > 0;
      const seen = new Set();
      const interests = [];
      for (const item of rawItems) {
        if (typeof item !== 'string') return fail(res, 400, 'interests must contain only strings');
        const interest = item.trim();
        if (!interest) continue;
        if (interest.length > MAX_INTEREST_LENGTH) {
          return fail(res, 400, `Each interest cannot exceed ${MAX_INTEREST_LENGTH} characters`);
        }
        const dedupeKey = interest.toLowerCase();
        if (seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);
        interests.push(interest);
      }
      if (interests.length > MAX_INTERESTS) {
        return fail(res, 400, `interests cannot contain more than ${MAX_INTERESTS} items`);
      }
      if (interests.length === 0 && sentNonEmptyValue) {
        return fail(res, 400, 'interests must contain at least one non-empty value');
      }
      cleanBody.interests = interests;
    }

    if (Object.prototype.hasOwnProperty.call(body, 'claimedSkills')) {
      const rawSkills = body.claimedSkills;
      if (!Array.isArray(rawSkills)) {
        return fail(res, 400, 'claimedSkills must be an array of strings');
      }
      if (rawSkills.length > MAX_SKILLS) {
        return fail(res, 400, `claimedSkills cannot contain more than ${MAX_SKILLS} items`);
      }
      const normalized = [];
      const seen = new Set();
      for (const item of rawSkills) {
        if (typeof item !== 'string') return fail(res, 400, 'claimedSkills must contain only strings');
        const skill = item.trim();
        if (!skill) continue;
        if (skill.length > MAX_SKILL_LENGTH) {
          return fail(res, 400, `Each skill cannot exceed ${MAX_SKILL_LENGTH} characters`);
        }
        const key = skill.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        normalized.push(skill);
      }
      cleanBody.claimedSkills = normalized;
      cleanBody.detectedSkills = normalized;
    }

    req.cleanBody = cleanBody;
    return next();
  } catch (error) {
    return next(error);
  }
}

/**
 * Express 404 handler for unmatched routes.
 * @param {import('express').Request} req Express request.
 * @param {import('express').Response} res Express response.
 * @returns {void}
 */
function notFound(req, res) {
  const method = typeof req.method === 'string' ? req.method : 'UNKNOWN';
  const url = typeof req.originalUrl === 'string' ? req.originalUrl : '';
  const message = `Route not found: ${method} ${url}`;
  res.status(404).json({ success: false, error: message, message });
}

/**
 * Central error handler producing the shared error envelope (`error` and `message`).
 * @param {*} err Thrown error.
 * @param {import('express').Request} req Express request.
 * @param {import('express').Response} res Express response.
 * @param {import('express').NextFunction} next Express next callback.
 * @returns {void}
 */
function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    next(err);
    return;
  }

  const error =
    err !== null && (typeof err === 'object' || typeof err === 'function')
      ? err
      : new Error('Unknown error');
  const isProduction = process.env.NODE_ENV === 'production';
  const payload = { success: false, error: 'Internal server error', message: 'Internal server error' };
  let status = 500;

  if (error.name === 'ValidationError') {
    status = 400;
    payload.message = error.message || 'Validation failed';
    payload.error = payload.message;
    if (isPlainObject(error.errors)) {
      payload.errors = Object.entries(error.errors).reduce((details, [field, fieldError]) => {
        details[field] = fieldError && fieldError.message ? fieldError.message : 'Invalid value';
        return details;
      }, {});
    }
  } else if (error.name === 'CastError') {
    status = 400;
    payload.message = `Invalid ${error.path || 'field'}`;
    payload.error = payload.message;
  } else if (Number(error.code) === 11000) {
    status = 409;
    const source = isPlainObject(error.keyPattern) ? error.keyPattern : error.keyValue;
    const keys = isPlainObject(source) ? Object.keys(source) : [];
    payload.message = keys.length > 0 ? `Duplicate value for: ${keys.join(', ')}` : 'Duplicate value';
    payload.error = payload.message;
  } else if (error.type === 'entity.parse.failed' || (error instanceof SyntaxError && error.status === 400)) {
    status = 400;
    payload.message = 'Invalid JSON body';
    payload.error = payload.message;
  } else if (error.type === 'entity.too.large') {
    status = 413;
    payload.message = 'Request body too large';
    payload.error = payload.message;
  } else {
    const candidateStatus = Number(error.status || error.statusCode);
    if (candidateStatus >= 400 && candidateStatus < 600) {
      status = candidateStatus;
      payload.message = error.message || 'Request failed';
      payload.error = payload.message;
    }
  }

  if (!isProduction && typeof error.stack === 'string') {
    payload.stack = error.stack;
  }

  if (status >= 500) {
    console.error('Server Error:', isProduction ? payload.message : error);
  }

  res.status(status).json(payload);
}

module.exports = { validateObjectId, validateBody, validateCandidatePatch, errorHandler, notFound };
