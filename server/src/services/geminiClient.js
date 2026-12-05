'use strict';

const { GoogleGenerativeAI } = require('@google/generative-ai');
const { AI_REQUEST_TIMEOUT_MS, DEFAULT_GEMINI_MODEL } = require('../config/constants');
const { getApiKeyManager } = require('./apiKeyManager');

/**
 * Strips optional markdown code fences and parses strict JSON from LLM text output.
 * @param {string} rawText
 * @returns {any}
 */
function parseJsonFromLlmText(rawText) {
  const cleaned = String(rawText || '')
    .replace(/^```json\s*/gi, '')
    .replace(/^```\s*/gi, '')
    .replace(/\s*```$/gi, '')
    .replace(/```json\s*/gi, '')
    .replace(/```/g, '')
    .trim();

  if (!cleaned) {
    throw new Error('Gemini returned an empty response.');
  }

  return JSON.parse(cleaned);
}

/**
 * Executes a Gemini JSON-mode prompt through ApiKeyManager multi-key failover
 * with centralized timeout enforcement and safe fence-stripped JSON parsing.
 */
async function generateGeminiJson({
  prompt,
  temperature = 0,
  modelName = DEFAULT_GEMINI_MODEL,
  timeoutMs = AI_REQUEST_TIMEOUT_MS,
  timeoutMessage = 'Gemini AI request timed out.',
}) {
  const geminiManager = getApiKeyManager('GEMINI');

  if (geminiManager.getHealthSummary().totalKeys === 0) {
    const err = new Error('GEMINI API key is not configured.');
    err.status = 503;
    err.code = 'NO_API_KEYS_CONFIGURED';
    throw err;
  }

  return geminiManager.execute(async (apiKey) => {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: modelName,
      generationConfig: {
        responseMimeType: 'application/json',
        temperature,
      },
    });

    const result = await Promise.race([
      model.generateContent(prompt),
      new Promise((_, reject) =>
        setTimeout(() => {
          const timeoutErr = new Error(timeoutMessage);
          timeoutErr.name = 'TimeoutError';
          reject(timeoutErr);
        }, timeoutMs)
      ),
    ]);

    return parseJsonFromLlmText(result.response.text());
  });
}

module.exports = {
  parseJsonFromLlmText,
  generateGeminiJson,
};
