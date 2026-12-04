
/**
 * CareerBridge AI
 * Member 4 - Roadmap and Course Recommendation Routes
 *
 * POST /api/roadmap/generate
 * GET  /api/courses/:candidateId
 */

const express = require("express");
const mongoose = require("mongoose");

const Candidate = require("../models/Candidate");

const {
    findMockCandidateById
} = require("../mock/mockCandidates");

const {
    generateRoadmap
} = require("../services/roadmapService");

const {
    getRecommendationsForSkills
} = require("../services/youtubeService");

const router = express.Router();

// Enable mock data for local testing without MongoDB
const USE_MOCK_DATA = process.env.USE_MOCK_DATA === "true";

/**
 * Find candidate from mock data or MongoDB.
 */
async function findCandidateById(candidateId, fields) {
    if (USE_MOCK_DATA) {
        return findMockCandidateById(candidateId);
    }

    return Candidate.findById(candidateId).select(fields);
}

/**
 * POST /api/roadmap/generate
 * Generate a personalized four-week learning roadmap.
 */
router.post("/roadmap/generate", async (req, res) => {
    try {
        const { candidateId, dailyStudyHours } = req.body || {};

        if (
            !candidateId ||
            !mongoose.Types.ObjectId.isValid(candidateId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid candidate ID."
            });
        }

        if (
            typeof dailyStudyHours !== "number" ||
            !Number.isFinite(dailyStudyHours) ||
            dailyStudyHours <= 0 ||
            dailyStudyHours > 24
        ) {
            return res.status(400).json({
                success: false,
                message: "Daily study hours must be between 0 and 24."
            });
        }

        const candidate = await findCandidateById(
            candidateId,
            "name targetRole interests claimedSkills missingSkills verifiedSkills needsRevisionSkills pillarScores overallScore"
        );

        if (!candidate) {
            return res.status(404).json({
                success: false,
                message: "Candidate not found."
            });
        }

        const diagnostic = {
            missingSkills: candidate.missingSkills || [],
            needsRevisionSkills: candidate.needsRevisionSkills || [],
            verifiedSkills: candidate.verifiedSkills || [],
            pillarScores: candidate.pillarScores || {},
            overallScore: candidate.overallScore
        };

        const roadmap = await generateRoadmap({
            candidate:
                typeof candidate.toObject === "function"
                    ? candidate.toObject()
                    : candidate,
            diagnostic,
            dailyStudyHours
        });

        return res.status(200).json({
            success: true,
            message: "Roadmap generated successfully.",
            data: roadmap
        });

    } catch (error) {
        console.error("Roadmap generation failed:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to generate roadmap."
        });
    }
});

/**
 * GET /courses/:candidateId
 * Recommend YouTube playlists for candidate skill gaps.
 */
router.get("/courses/:candidateId", async (req, res) => {
    try {
        const { candidateId } = req.params;

        if (
            !candidateId ||
            !mongoose.Types.ObjectId.isValid(candidateId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid candidate ID."
            });
        }

        const candidate = await findCandidateById(
            candidateId,
            "missingSkills needsRevisionSkills"
        );

        if (!candidate) {
            return res.status(404).json({
                success: false,
                message: "Candidate not found."
            });
        }

        const skills = [
            ...new Set([
                ...(candidate.missingSkills || []),
                ...(candidate.needsRevisionSkills || [])
            ])
        ];

        if (skills.length === 0) {
            return res.status(200).json({
                success: true,
                message: "No skill gaps found.",
                data: []
            });
        }

        const recommendations =
            await getRecommendationsForSkills(skills);

        return res.status(200).json({
            success: true,
            message: "Course recommendations retrieved.",
            data: recommendations
        });

    } catch (error) {
        console.error("Course recommendation failed:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve course recommendations."
        });
    }
});

module.exports = router;
