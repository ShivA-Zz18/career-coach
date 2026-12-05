'use strict';

const mongoose = require('mongoose');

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
 * Compatibility helper returning the canonical Candidate Mongoose model.
 * @returns {import('mongoose').Model}
 */
const getCandidateModel = () => require('../models/Candidate');

module.exports = connectDB;
module.exports.connectDB = connectDB;
module.exports.getCandidateModel = getCandidateModel;
