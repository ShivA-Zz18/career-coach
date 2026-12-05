const mongoose = require('mongoose');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SKILL_FIELDS = [
  'claimedSkills',
  'missingSkills',
  'verifiedSkills',
  'needsRevisionSkills',
  'detectedSkills',
  'skillGaps',
];

/**
 * Trims, lowercases, drops empty values and de-duplicates a list of skills.
 * @param {*} value Candidate value, expected to be an array of strings.
 * @returns {string[]} Clean skills in first-seen order, or [] when value is not an array.
 */
function normalizeSkills(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const skills = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const skill = item.trim().toLowerCase();
    if (!skill || seen.has(skill)) continue;
    seen.add(skill);
    skills.push(skill);
  }
  return skills;
}

/**
 * Normalizes the four skill arrays inside a query update document (top level and $set).
 * @param {*} update The object handed to findOneAndUpdate / updateOne.
 * @returns {void}
 */
function normalizeUpdateSkills(update) {
  if (!update || typeof update !== 'object' || Array.isArray(update)) return;
  const targets = [update];
  const set = update.$set;
  if (set && typeof set === 'object' && !Array.isArray(set)) targets.push(set);
  for (const target of targets) {
    for (const field of SKILL_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(target, field)) {
        target[field] = normalizeSkills(target[field]);
      }
    }
  }
}

/**
 * Trims every string entry of an array, leaving other values and non-arrays untouched.
 * @param {*} value Array set on the interests path.
 * @returns {string[]|*} Trimmed copy of the array, or the value unchanged.
 */
function trimStringList(value) {
  if (!Array.isArray(value)) return value;
  return value.map((item) => (typeof item === 'string' ? item.trim() : item));
}

const pillarScoresSchema = new mongoose.Schema(
  {
    aptitude: { type: Number, default: 0, min: 0, max: 100 },
    problemSolving: { type: Number, default: 0, min: 0, max: 100 },
    resumeTech: { type: Number, default: 0, min: 0, max: 100 }
  },
  { _id: false }
);

const roadmapStepSchema = new mongoose.Schema(
  {
    week: { type: Number, min: 1, max: 4 },
    title: { type: String },
    focusSkills: { type: [String] },
    tasks: { type: [String] },
    goal: { type: String },
    recommendedPlaylists: {
      type: [
        new mongoose.Schema(
          {
            title: { type: String },
            url: { type: String },
            channelTitle: { type: String },
            skill: { type: String },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
  },
  { _id: false }
);

const courseSchema = new mongoose.Schema(
  {
    skill: { type: String },
    title: { type: String },
    url: { type: String },
    channel: { type: String },
    source: { type: String },
    type: { type: String }
  },
  { _id: false }
);

const candidateSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, default: 'Student', maxlength: 100 },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 254,
      validate: {
        validator: (value) => value === undefined || value === null || value === '' || EMAIL_REGEX.test(value),
        message: 'email must be a valid email address'
      }
    },
    targetRole: { type: String, trim: true, required: true, maxlength: 100 },
    domain: { type: String, trim: true, default: 'Software Engineering', maxlength: 100 },
    experienceLevel: { type: String, trim: true, default: 'Fresher / Student', maxlength: 60 },
    location: { type: String, trim: true, default: 'India', maxlength: 120 },
    interests: { type: [String], default: [], set: trimStringList },
    resumeText: { type: String, default: '', select: false },
    resumeFileName: { type: String, trim: true },
    resumeUrl: { type: String, trim: true, default: '' },
    resumeAnalyzed: { type: Boolean, default: false },
    quizPassed: { type: Boolean, default: false },
    progressionState: {
      type: String,
      enum: ['LOCKED', 'RESUME_ANALYZED', 'QUIZ_PASSED'],
      default: 'LOCKED'
    },
    extractedProfile: {
      education: { type: [String], default: [] },
      projects: { type: [String], default: [] },
      experience: { type: [String], default: [] },
      skills: { type: [String], default: [] }
    },
    requiredSkillsAnalysis: { type: mongoose.Schema.Types.Mixed, default: null },
    detectedSkills: { type: [String], default: [] },
    skillGaps: { type: [String], default: [] },
    claimedSkills: { type: [String], default: [] },
    missingSkills: { type: [String], default: [] },
    verifiedSkills: { type: [String], default: [] },
    needsRevisionSkills: { type: [String], default: [] },
    pillarScores: { type: pillarScoresSchema, default: () => ({}) },
    overallScore: { type: Number, default: 0, min: 0, max: 100 },
    latestAssessment: { type: mongoose.Schema.Types.ObjectId, ref: 'Assessment', default: null },
    roadmapHash: { type: String, default: '' },
    roadmapCachedPayload: { type: mongoose.Schema.Types.Mixed, default: null },
    roadmap: { type: [roadmapStepSchema], default: [] },
    coursesHash: { type: String, default: '' },
    coursesCachedPayload: { type: mongoose.Schema.Types.Mixed, default: null },
    courses: { type: [courseSchema], default: [] }
  },
  { timestamps: true }
);

candidateSchema.index({ createdAt: -1 });

candidateSchema.pre('save', function normalizeSkillsOnSave(next) {
  for (const field of SKILL_FIELDS) {
    if (this.isModified(field)) {
      this[field] = normalizeSkills(this[field]);
    }
  }
  next();
});

candidateSchema.pre('findOneAndUpdate', function normalizeSkillsOnFindOneAndUpdate(next) {
  normalizeUpdateSkills(this.getUpdate());
  next();
});

candidateSchema.pre('updateOne', function normalizeSkillsOnUpdateOne(next) {
  normalizeUpdateSkills(this.getUpdate());
  next();
});

const Candidate = mongoose.models.Candidate || mongoose.model('Candidate', candidateSchema);

Candidate.normalizeSkills = normalizeSkills;

module.exports = Candidate;
