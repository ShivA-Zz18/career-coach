'use strict';

require('dotenv').config();
const app = require('./src/app');
const { connectDB } = require('./src/config/db');
const { seedJobs } = require('./src/seed/jobsSeed');

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();
    const seedResult = await seedJobs({ onlyIfEmpty: true });
    if (seedResult.seeded) {
      console.log(`Seeded ${seedResult.count} curated jobs into MongoDB.`);
    }

    app.listen(PORT, () => {
      console.log(`CareerBridge AI server running on http://localhost:${PORT}`);
      console.log(`Health check: http://localhost:${PORT}/api/health`);
    });
  } catch (err) {
    console.error(`Server startup failed: ${err.message}`);
    process.exit(1);
  }
};

startServer();
