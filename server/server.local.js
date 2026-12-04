
/**
 * CareerBridge AI
 * Member 4 - Local Testing Server
 * Runs without MongoDB.
 */

require("dotenv").config();

const express = require("express");
const cors = require("cors");

const roadmapRoutes = require("./src/routes/roadmapRoutes");

const app = express();

app.use(cors());
app.use(express.json());

// Health check
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "CareerBridge AI Member 4 Local Server is running!",
        database: "Mock data - MongoDB not connected"
    });
});

// Register Member 4 routes
app.use("/api", roadmapRoutes);

const PORT = process.env.LOCAL_PORT || 5001;

app.listen(PORT, () => {
    console.log("----------------------------------");
    console.log("CareerBridge AI - Local Server");
    console.log(`Server running: http://localhost:${PORT}`);
    console.log("MongoDB: Not required");
    console.log("----------------------------------");
});
