/**
 * CareerBridge AI
 * Member 4 - Learning Roadmap Service
 *
 * Responsible for generating personalized
 * four-week learning roadmaps using Gemini AI.
 */

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

const GEMINI_API_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

  /**
 * Extract and parse JSON returned by Gemini.
 */
function parseGeminiResponse(response) {
    const generatedText =
        response?.candidates?.[0]?.content?.parts
            ?.map((part) => part.text || "")
            .join("");

    if (!generatedText) {
        throw new Error("Gemini returned an empty response.");
    }

    const cleanedText = generatedText
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/, "")
        .trim();

    try {
        return JSON.parse(cleanedText);
    } catch (error) {
        throw new Error("Gemini returned invalid JSON.");
    }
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
 * Send the roadmap prompt to Gemini AI with automatic retries.
 */
async function generateWithGemini(prompt) {
    if (!GEMINI_API_KEY) {
        throw new Error("GEMINI_API_KEY is missing.");
    }

    const maxAttempts = 3;
    const retryableStatuses = [429, 500, 502, 503, 504];

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            const response = await fetch(
                `${GEMINI_API_URL}?key=${GEMINI_API_KEY}`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        contents: [
                            {
                                parts: [{ text: prompt }]
                            }
                        ],
                        generationConfig: {
                            responseMimeType: "application/json",
                            temperature: 0.4
                        }
                    }),
                    signal: AbortSignal.timeout(30000)
                }
            );

            if (!response.ok) {
                const errorDetails = await response.text();

                if (
                    retryableStatuses.includes(response.status) &&
                    attempt < maxAttempts
                ) {
                    console.log(
                        `Gemini API temporarily unavailable (${response.status}). Retry ${attempt}/${maxAttempts}...`
                    );

                    await new Promise(resolve =>
                        setTimeout(resolve, attempt * 2000)
                    );

                    continue;
                }

                throw new Error(
                    `Gemini API error (${response.status}): ${errorDetails}`
                );
            }

            const result = await response.json();

            return parseGeminiResponse(result);

        } catch (error) {
            const isApiError = error.message.startsWith("Gemini API error");
            const isTimeout = error.name === "TimeoutError";
            const isNetworkError =
                error.name === "TypeError" ||
                error.name === "AbortError" ||
                isTimeout;

            if (isApiError && !retryableStatuses.some(status =>
                error.message.startsWith(`Gemini API error (${status})`)
            )) {
                throw error;
            }

            if (!isApiError && !isNetworkError) {
                throw error;
            }

            if (attempt === maxAttempts) {
                throw new Error(
                    `Gemini request failed after ${maxAttempts} attempts: ${error.message}`
                );
            }

            console.log(
                `Gemini request failed (${error.message}). Retry ${attempt}/${maxAttempts}...`
            );

            await new Promise(resolve =>
                setTimeout(resolve, attempt * 2000)
            );
        }
    }

    throw new Error("Gemini request failed after multiple attempts.");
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

    const roadmap = await generateWithGemini(prompt);

    validateRoadmap(roadmap, dailyStudyHours);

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