'use strict';

const mongoose = require('mongoose');

/**
 * Fallback Candidate schema used only while Member 2's `models/Candidate.js`
 * is still an empty placeholder. Once Member 2 merges their PR, `getCandidateModel`
 * automatically uses their model instead.
 */
const fallbackCandidateSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, default: 'Candidate' },
    email: { type: String, trim: true, lowercase: true, default: '' },
    targetRole: { type: String, trim: true, required: true },
    domain: { type: String, trim: true, default: 'Software Engineering' },
    interests: { type: [String], default: [] },
    location: { type: String, trim: true, default: 'India' },
    resumeText: { type: String, default: '' },
    resumeUrl: { type: String, default: '' },
    extractedProfile: {
      education: { type: [String], default: [] },
      projects: { type: [String], default: [] },
      experience: { type: [String], default: [] },
      skills: { type: [String], default: [] },
    },
    claimedSkills: { type: [String], default: [] },
    verifiedSkills: { type: [String], default: [] },
    needsRevisionSkills: { type: [String], default: [] },
    missingSkills: { type: [String], default: [] },
  },
  { timestamps: true, strict: false }
);

/**
 * Connects to MongoDB using `MONGO_URI` (or `MONGODB_URI` if provided).
 * @returns {Promise<import('mongoose').Connection>}
 */
const connectDB = async () => {
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGO_URI is not configured in environment variables.');
  }

  const conn = await mongoose.connect(uri);
  console.log(`MongoDB Connected: ${conn.connection.host}`);
  return conn.connection;
};

/**
 * Returns Member 2's Candidate Mongoose model if implemented, otherwise returns
 * a compatible fallback model bound to the `candidates` collection.
 * @returns {import('mongoose').Model}
 */
const getCandidateModel = () => {
  try {
    const imported = require('../models/Candidate');
    if (imported && typeof imported.findById === 'function' && typeof imported.create === 'function') {
      return imported;
    }
  } catch {
    // Member 2 model not available yet; fall back cleanly below.
  }

  return mongoose.models.Candidate || mongoose.model('Candidate', fallbackCandidateSchema);
};

module.exports = connectDB;
module.exports.connectDB = connectDB;
module.exports.getCandidateModel = getCandidateModel;
