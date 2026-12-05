'use strict';

const mongoose = require('mongoose');

const jobSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    company: { type: String, required: true, trim: true },
    opportunityType: {
      type: String,
      enum: ['Internship', 'Entry-Level'],
      required: true,
    },
    domain: {
      type: String,
      enum: [
        'Web Development',
        'AI/ML',
        'Data Science',
        'Cybersecurity',
        'Cloud',
        'Software Engineering',
      ],
      required: true,
    },
    location: { type: String, required: true, trim: true },
    locationScope: {
      type: String,
      enum: ['Local', 'Nearby', 'Across India', 'Remote'],
      default: 'Across India',
    },
    workMode: {
      type: String,
      enum: ['On-site', 'Hybrid', 'Remote'],
      default: 'Hybrid',
    },
    experienceLevel: {
      type: String,
      default: 'Fresher / 0-1 Years',
      trim: true,
    },
    stipendOrSalary: { type: String, required: true, trim: true },
    requiredSkills: { type: [String], required: true, default: [] },
    preferredSkills: { type: [String], default: [] },
    description: { type: String, required: true, trim: true },
    applyUrl: { type: String, required: true, trim: true },
    source: { type: String, default: 'Curated Portal', trim: true },
    verifiedSource: { type: String, default: 'Verified Company Portal', trim: true },
    postedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

jobSchema.index({ title: 1, company: 1 }, { unique: true });

module.exports = mongoose.models.Job || mongoose.model('Job', jobSchema);
