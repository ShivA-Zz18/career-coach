
/**
 * CareerBridge AI
 * Member 4 - YouTube Course Recommendation Service
 *
 * Finds relevant learning playlists based on student skill gaps.
 */

const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY;

const YOUTUBE_API_URL =
    "https://www.googleapis.com/youtube/v3";

/**
 * Search YouTube for playlists related to a skill.
 */
async function searchPlaylistsForSkill(skill) {
    // Check API key
    if (!YOUTUBE_API_KEY) {
        throw new Error("YOUTUBE_API_KEY is missing.");
    }

    // Validate skill
    if (typeof skill !== "string" || !skill.trim()) {
        throw new Error("A valid skill name is required.");
    }

    // Prepare YouTube API parameters
    const params = new URLSearchParams({
        part: "snippet",
        q: `${skill.trim()} complete course tutorial`,
        type: "playlist",
        maxResults: "5",
        key: YOUTUBE_API_KEY
    });

    let response;

    // Send request with a 10-second timeout
    try {
        response = await fetch(
            `${YOUTUBE_API_URL}/search?${params.toString()}`,
            {
                signal: AbortSignal.timeout(10000)
            }
        );
    } catch (error) {
        if (
            error.name === "TimeoutError" ||
            error.name === "AbortError"
        ) {
            throw new Error("YouTube API request timed out.");
        }

        throw new Error("Unable to connect to YouTube API.");
    }

    // Handle API errors
    if (!response.ok) {
        throw new Error(
            `YouTube API error: ${response.status}`
        );
    }

    const data = await response.json();

// Validate YouTube API response
if (!data || !Array.isArray(data.items)) {
    throw new Error("Invalid response received from YouTube API.");
}

// Convert API response into a clean playlist structure
const playlists = data.items.map((item) => {
        const playlistId = item.id?.playlistId || null;

        return {
            playlistId,
            title: item.snippet?.title || null,
            channelTitle: item.snippet?.channelTitle || null,
            thumbnail:
                item.snippet?.thumbnails?.medium?.url ||
                item.snippet?.thumbnails?.default?.url ||
                null,
            url: playlistId
                ? `https://www.youtube.com/playlist?list=${playlistId}`
                : null
        };
    });

    // Remove duplicate or incomplete playlist records
    const uniquePlaylists = [
        ...new Map(
            playlists
                .filter((playlist) => playlist.playlistId)
                .map((playlist) => [
                    playlist.playlistId,
                    playlist
                ])
        ).values()
    ];

    return uniquePlaylists;
}

/**
 * Get YouTube course recommendations for multiple skills.
 */
async function getRecommendationsForSkills(skills = []) {
    // Validate skills input
    if (!Array.isArray(skills) || skills.length === 0) {
        return [];
    }

    // Remove duplicate and invalid skills
    // Limit searches to five skills to control API quota
    const limitedSkills = [
        ...new Set(
            skills
                .filter((skill) => typeof skill === "string")
                .map((skill) => skill.trim())
                .filter(Boolean)
        )
    ].slice(0, 5);

    const recommendations = [];

    // Search playlists for each skill
    for (const skill of limitedSkills) {
        try {
            const playlists =
                await searchPlaylistsForSkill(skill);

            recommendations.push({
                skill,
                playlists
            });

        } catch (error) {
            console.error(
                `YouTube recommendation failed for ${skill}:`,
                error.message
            );

            // Continue even if one skill search fails
            recommendations.push({
                skill,
                playlists: [],
                error: "Recommendations temporarily unavailable."
            });
        }
    }

    return recommendations;
}

/**
 * Export service functions.
 */
module.exports = {
    searchPlaylistsForSkill,
    getRecommendationsForSkills
};
