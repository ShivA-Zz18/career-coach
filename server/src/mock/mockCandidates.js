const mockCandidates = [
    {
        _id: "674a12345678901234567890",
        name: "Test Student",
        targetRole: "Full Stack Developer",
        interests: ["Web Development"],
        claimedSkills: ["HTML", "CSS"],
        missingSkills: ["JavaScript", "React", "Node.js"],
        verifiedSkills: ["HTML", "CSS"],
        needsRevisionSkills: ["SQL"],
        pillarScores: {
            aptitude: 75,
            problemSolving: 65,
            resumeTech: 70
        },
        overallScore: 70
    }
];

function findMockCandidateById(id) {
    return mockCandidates.find(
        candidate => candidate._id === id
    ) || null;
}

module.exports = {
    mockCandidates,
    findMockCandidateById
};