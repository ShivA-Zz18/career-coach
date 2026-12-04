# CareerBridge AI – Member 4 Documentation

## Learning Roadmap & Course Recommendation Module

**Team Role:** Member 4  
**Project:** CareerBridge AI – From Learning to Placement

## 1. Module Overview

This module helps candidates improve their technical skills through personalized learning roadmaps and online course recommendations.

### Main Features
- Personalized four-week learning roadmap.
- 28-day learning plan.
- Daily learning tasks and practical exercises.
- Skill-based course recommendations.
- YouTube playlist integration.

## 2. Technologies Used

- Node.js
- Express.js
- JavaScript
- Google Gemini API
- YouTube Data API v3
- REST API

## 3. API Endpoints

### API 1: Generate Learning Roadmap

**Method:** POST

**Endpoint:** `/api/roadmap/generate`

**Description:** Generates a personalized four-week roadmap using Gemini AI.

**Request Body:**

```json
{
  "candidateId": "674a12345678901234567890",
  "dailyStudyHours": 2
}
```

**Successful Response:**

```json
{
  "success": true,
  "message": "Roadmap generated successfully.",
  "data": {
    "title": "Personalized Learning Roadmap",
    "duration": "4 weeks",
    "weeks": []
  }
}
```

The actual response contains four weeks, each with seven daily learning plans.

### API 2: Get Course Recommendations

**Method:** GET

**Endpoint:** `/api/courses/:candidateId`

**Description:** Retrieves YouTube playlists based on the candidate's missing and revision skills.

**Example:**

`http://localhost:5001/api/courses/674a12345678901234567890`

**Response Structure:**

```json
{
  "success": true,
  "message": "Course recommendations retrieved.",
  "data": [
    {
      "skill": "JavaScript",
      "playlists": [
        {
          "playlistId": "PLAYLIST_ID",
          "title": "JavaScript Complete Course",
          "channelTitle": "Channel Name",
          "thumbnail": "THUMBNAIL_URL",
          "url": "YOUTUBE_PLAYLIST_URL"
        }
      ]
    }
  ]
}
```

## 4. Environment Configuration

The server `.env` file requires:

```env
GEMINI_API_KEY=your_gemini_api_key
YOUTUBE_API_KEY=your_youtube_api_key
USE_MOCK_DATA=true
LOCAL_PORT=5001
```

Never upload `.env` or expose API keys on GitHub.

## 5. Local Testing Without MongoDB

Start the local testing server using PowerShell:

```powershell
cd C:\Users\am\Desktop\hackthon\career-coach\server
$env:USE_MOCK_DATA="true"
node .\server.local.js
```

**Health Check:**

`http://localhost:5001`

**Course Recommendations:**

`http://localhost:5001/api/courses/674a12345678901234567890`

The roadmap endpoint requires a POST request with JSON data.

## 6. Validation and Error Handling

The module validates:

- Candidate ID format.
- Candidate existence.
- Daily study hours.
- Gemini-generated roadmap structure.
- Four-week roadmap format.
- Seven daily plans per week.
- Learning tasks and resources.

It also handles invalid input and external API failures.

## 7. Member 4 Files

| File | Responsibility |
|---|---|
| `src/services/roadmapService.js` | Gemini roadmap generation |
| `src/services/youtubeService.js` | YouTube playlist recommendations |
| `src/routes/roadmapRoutes.js` | API endpoints |
| `src/mock/mockCandidates.js` | Mock candidate data |
| `server.local.js` | Local testing without MongoDB |

## 8. Testing Summary

The following tests have been performed:

- Local server startup without MongoDB.
- Health-check endpoint.
- Gemini roadmap generation (successful generation verified).
- Four-week and 28-day roadmap validation.
- YouTube playlist recommendations.
- Invalid candidate ID handling.
- Invalid study hours handling.
- Candidate-not-found handling.

## 9. Integration Notes

Before integrating with the main backend:

1. Ensure the Candidate model is available.
2. Ensure the main Express server imports the roadmap routes.
3. Configure Gemini and YouTube API keys.
4. Let the main server manage the MongoDB connection.
5. Test both endpoints using actual candidate records.

The mock server is for independent development and testing only. It does not replace the main application server.

---

**Developed by: Member 4**  
**Project: CareerBridge AI – From Learning to Placement**