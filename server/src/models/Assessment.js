const mongoose = require('mongoose');

const CATEGORIES = ['aptitude', 'problemSolving', 'resumeTech'];
const REQUIRED_QUESTION_COUNT = 10;

const questionSchema = new mongoose.Schema(
  {
    questionText: { type: String, required: true, trim: true },
    category: { type: String, required: true, enum: CATEGORIES },
    options: {
      type: [String],
      validate: {
        validator: (options) =>
          Array.isArray(options) &&
          options.length === 4 &&
          options.every((option) => typeof option === 'string' && option.trim().length > 0),
        message: 'options must contain exactly 4 non-empty strings'
      }
    },
    correctAnswer: {
      type: Number,
      required: true,
      min: 0,
      max: 3,
      validate: { validator: Number.isInteger, message: 'correctAnswer must be an integer between 0 and 3' }
    },
    skill: { type: String, trim: true },
    explanation: { type: String }
  },
  { _id: true }
);

const answerSchema = new mongoose.Schema(
  {
    questionId: { type: mongoose.Schema.Types.ObjectId },
    selectedOption: {
      type: Number,
      min: 0,
      max: 3,
      validate: { validator: Number.isInteger, message: 'selectedOption must be an integer between 0 and 3' }
    },
    isCorrect: { type: Boolean }
  },
  { _id: false }
);

const assessmentSchema = new mongoose.Schema(
  {
    candidate: { type: mongoose.Schema.Types.ObjectId, ref: 'Candidate', required: true, index: true },
    questions: { type: [questionSchema], default: [] },
    answers: { type: [answerSchema], default: [] },
    pillarScores: {
      aptitude: { type: Number, default: 0, min: 0, max: 100 },
      problemSolving: { type: Number, default: 0, min: 0, max: 100 },
      resumeTech: { type: Number, default: 0, min: 0, max: 100 }
    },
    totalScore: { type: Number, default: 0, min: 0, max: 100 },
    status: { type: String, enum: ['generated', 'evaluated'], default: 'generated' },
    evaluatedAt: { type: Date }
  },
  { timestamps: true }
);

// Member 3 must build the full quiz before the first save (answers are added later).
assessmentSchema.path('questions').validate(
  (value) => Array.isArray(value) && value.length === REQUIRED_QUESTION_COUNT,
  'Assessment must contain exactly 10 questions'
);

assessmentSchema.index({ candidate: 1, createdAt: -1 });

module.exports = mongoose.models.Assessment || mongoose.model('Assessment', assessmentSchema);
