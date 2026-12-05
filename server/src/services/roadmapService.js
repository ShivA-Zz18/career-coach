/**
 * CareerBridge AI
 * Member 4 - Learning Roadmap Service
 *
 * Responsible for generating personalized
 * four-week learning roadmaps using Gemini AI (with deterministic fallback).
 */

const { generateGeminiJson } = require("./geminiClient");

function buildFallbackRoadmap({ candidate, diagnostic, dailyStudyHours }) {
    const gaps = [
        ...new Set([
            ...(diagnostic.missingSkills || []),
            ...(diagnostic.needsRevisionSkills || []),
            ...(candidate.claimedSkills || [])
        ].filter(Boolean))
    ];
    const focus = (i, fallback) => gaps[i] || fallback;
    const hours = Math.min(Number(dailyStudyHours) || 2, 4);

    const weekSpecs = [
        {
            week: 1,
            skill: focus(0, "core fundamentals"),
            objective: `Build solid foundations in ${focus(0, "core fundamentals")}`,
            milestone: `Complete hands-on practice module using ${focus(0, "core fundamentals")}`
        },
        {
            week: 2,
            skill: focus(1, "backend & apis"),
            objective: `Strengthen ${focus(1, "backend & apis")} and error handling`,
            milestone: `Implement validated REST endpoints or component workflows in ${focus(1, "backend & apis")}`
        },
        {
            week: 3,
            skill: focus(2, "databases & deployment"),
            objective: `Apply ${focus(2, "databases & deployment")} in an end-to-end mini project`,
            milestone: `Integrate ${focus(2, "databases & deployment")} with automated checks`
        },
        {
            week: 4,
            skill: focus(3, "system design & interview prep"),
            objective: `Polish portfolio and interview readiness for ${candidate.targetRole || "target role"}`,
            milestone: "Complete capstone project review and apply to top matched roles"
        }
    ];

    return {
        title: `4-Week ${candidate.targetRole || "Career"} Readiness Roadmap`,
        duration: "4 weeks",
        weeks: weekSpecs.map((spec) => ({
            week: spec.week,
            objective: spec.objective,
            skills: [spec.skill],
            days: Array.from({ length: 7 }, (_, dIdx) => ({
                day: dIdx + 1,
                topic: `${spec.skill} — Day ${dIdx + 1} Practice`,
                tasks: [
                    dIdx < 3
                        ? `Study core concepts and syntax for ${spec.skill}`
                        : dIdx < 6
                        ? `Build and test a practical mini-exercise on ${spec.skill}`
                        : `Review Week ${spec.week} notes and summarize key takeaways`
                ],
                estimatedHours: hours,
                resources: [`${spec.skill} official documentation & freeCodeCamp tutorials`],
                completionCriteria: `Complete Day ${dIdx + 1} exercise and commit progress`
            })),
            milestone: spec.milestone,
            assessment: {
                type: "Practical milestone check",
                description: spec.milestone
            }
        }))
    };
}

/**
 * Build instructions for generating a personalized
 * four-week learning roadmap.
 */
function buildRoadmapPrompt({
    candidate,
    diagnostic,
    dailyStudyHours
}) {
    return `
You are an expert career learning planner.

Create a personalized learning roadmap for this student.

STUDENT PROFILE:
${JSON.stringify(candidate, null, 2)}

DIAGNOSTIC RESULTS:
${JSON.stringify(diagnostic, null, 2)}

AVAILABLE STUDY TIME:
${dailyStudyHours} hours per day.

REQUIREMENTS:
1. Generate exactly 4 weeks.
2. Include 7 daily tasks in each week.
3. Identify skills that are missing or need revision.
4. Consider prerequisites before advanced topics.
5. Include practical exercises and projects.
6. Include learning resources for each relevant skill.
7. Provide estimated study hours for every task.
8. Include measurable completion criteria.
9. Include weekly objectives and assessments.
10. Do not claim that a skill is mastered without assessment evidence.
11. Respect the student's available daily study time.

Return valid JSON only, without Markdown code fences.

Use this JSON structure:
{
  "title": "Personalized Learning Roadmap",
  "duration": "4 weeks",
  "weeks": [
    {
      "week": 1,
      "objective": "Weekly objective",
      "skills": [],
      "days": [
        {
          "day": 1,
          "topic": "Topic",
          "tasks": [],
          "estimatedHours": 1,
          "resources": [],
          "completionCriteria": "Measurable result"
        }
      ],
      "milestone": "Weekly milestone",
      "assessment": {
        "type": "Practical assessment",
        "description": "Assessment details"
      }
    }
  ]
}
`;
}



/**
 * Generate a personalized four-week learning roadmap.
 */
async function generateRoadmap({
    candidate,
    diagnostic,
    dailyStudyHours
}) {
    if (!candidate || !diagnostic) {
        throw new Error(
            "Candidate profile and diagnostic results are required."
        );
    }

   if (
    !Number.isFinite(dailyStudyHours) ||
    dailyStudyHours <= 0 ||
    dailyStudyHours > 24
) {
    throw new Error("Invalid daily study hours.");
}

    const prompt = buildRoadmapPrompt({
        candidate,
        diagnostic,
        dailyStudyHours
    });

    let roadmap;
    try {
        roadmap = await generateGeminiJson({
            prompt,
            temperature: 0.4,
            timeoutMessage: "Gemini roadmap generation timed out."
        });
        validateRoadmap(roadmap, dailyStudyHours);
    } catch (err) {
        console.warn(`Gemini roadmap fallback activated (${err.message})`);
        roadmap = buildFallbackRoadmap({ candidate, diagnostic, dailyStudyHours });
        validateRoadmap(roadmap, dailyStudyHours);
    }

    return roadmap;
}

/**
 * Validate the generated roadmap structure.
 */
function validateRoadmap(roadmap, dailyStudyHours) {
    // Check roadmap structure
if (
    !roadmap ||
    typeof roadmap.title !== "string" ||
    !roadmap.title.trim() ||
    roadmap.duration !== "4 weeks" ||
    !Array.isArray(roadmap.weeks)
) {
    throw new Error("Invalid roadmap structure.");
}

    // Exactly four weeks required
    if (roadmap.weeks.length !== 4) {
        throw new Error("Roadmap must contain exactly 4 weeks.");
    }

    // Validate each week
    roadmap.weeks.forEach((week, index) => {

        if (week.week !== index + 1) {
            throw new Error("Invalid week numbering.");
        }


// Validate weekly skills
if (
    !Array.isArray(week.skills) ||
    week.skills.length === 0 ||
    !week.skills.every(
        skill => typeof skill === "string" && skill.trim()
    )
) {
    throw new Error(
        `Week ${index + 1} has invalid skills.`
    );
}

        // Validate weekly objective, milestone and assessment
        if (
            typeof week.objective !== "string" ||
            !week.objective.trim() ||
            typeof week.milestone !== "string" ||
            !week.milestone.trim() ||
            !week.assessment ||
typeof week.assessment.type !== "string" ||
!week.assessment.type.trim() ||
typeof week.assessment.description !== "string" ||
!week.assessment.description.trim()


        ) {
            throw new Error(
                `Week ${index + 1} has incomplete weekly details.`
            );
        }

        // Exactly seven days required per week
        if (!Array.isArray(week.days) || week.days.length !== 7) {
            throw new Error(
                `Week ${index + 1} must contain exactly 7 days.`
            );
        }

        // Validate each day
        week.days.forEach((day, dayIndex) => {

            if (day.day !== dayIndex + 1) {
                throw new Error(
                    `Invalid day numbering in week ${index + 1}.`
                );
            }

            // Validate topic and learning tasks
            if (
                typeof day.topic !== "string" ||
                !day.topic.trim() ||
                !Array.isArray(day.tasks) ||
                day.tasks.length === 0 ||
                !day.tasks.every(
                    task => typeof task === "string" && task.trim()
                )
            ) {
                throw new Error(
                    `Week ${index + 1}, Day ${day.day} has incomplete learning tasks.`
                );
            }

            // Validate completion criteria
            if (
                typeof day.completionCriteria !== "string" ||
                !day.completionCriteria.trim()
            ) {
                throw new Error(
                    `Week ${index + 1}, Day ${day.day} has no completion criteria.`
                );
            }

            // Validate learning resources
if (
    !Array.isArray(day.resources) ||
    day.resources.length === 0 ||
    !day.resources.every(
        resource => typeof resource === "string" && resource.trim()
    )
) {
    throw new Error(
        `Week ${index + 1}, Day ${day.day} has invalid learning resources.`
    );
}

            // Validate estimated study hours
            if (
                typeof day.estimatedHours !== "number" ||
                !Number.isFinite(day.estimatedHours) ||
                day.estimatedHours <= 0
            ) {
                throw new Error("Invalid task study hours.");
            }

            // Enforce daily study-time limit
            if (day.estimatedHours > dailyStudyHours) {
                throw new Error(
                    `Week ${index + 1}, Day ${day.day} exceeds the daily study limit.`
                );
            }
        });
    });

    return true;
}
// Add module export below this closing brace
module.exports = {
    generateRoadmap
};