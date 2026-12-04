# CareerBridge AI (`career-coach`)

AI-powered career readiness platform combining a **4-step guided Career Coach** with a **curated Job & Internship Portal**.

## Features & Architecture

1. **Career Coach (Guided 4-Step Pipeline)**
   - **Step 1 — Upload Resume & Target Role**: Select a domain (`AI/ML`, `Web Development`, `Data Science`, `Cybersecurity`, `Cloud`, `Software Engineering`), target role, interests, and upload a PDF resume (`POST /api/documents/scan`).
   - **Step 2 — Resume Analysis & Required Skills for the Job**: Extracts education, projects, experience, and claimed skills via `pdf-parse` (with optional Gemini JSON enrichment), and compares them against curated job requirements for the target role.
   - **Step 3 — 10-Question Resume-Based Diagnostic** *(Member 3)*: Generates 10 MCQs across Aptitude, Problem-Solving/Code Output, and Resume-Tech (`POST /api/diagnostic/generate` & `/evaluate`) to separate `verifiedSkills` from `needsRevisionSkills`.
   - **Step 4 — Skill Gaps, 4-Week Roadmap & Curated Courses** *(Member 4)*: Builds a 4-week study plan with daily task tracking (`POST /api/roadmap/generate`) and pairs gaps with YouTube Data API v3 playlists & free courses (`GET /api/courses/:candidateId`).

2. **Job & Internship Portal (`/jobs`)**
   - Separate standalone feature to search **Internships** and **Entry-Level Jobs** across `Local`, `Nearby`, `Across India`, and `Remote` scopes (`GET /api/jobs` and `GET /api/jobs/match/:candidateId`).
   - Seeded with `20` curated real-world roles (no AI-invented jobs) and ranked deterministically by `% Match` against `verifiedSkills`.

---

## Team Branch & Module Ownership

| Member | Branch | Scope |
|---|---|---|
| **Member 1 (Lead)** | `main` | Core Express/MongoDB setup, PDF Resume Scanner (`POST /api/documents/scan`), Curated 20-Job Seed & Matcher (`GET /api/jobs/match/:candidateId`), and React Frontend |
| **Member 2** | `feat/db-candidate` | `Candidate.js`, `Assessment.js`, `candidateRoutes.js` (`GET/PATCH /api/candidates/:id`), `validateMiddleware.js` |
| **Member 3** | `feat/ai-diagnostic` | `diagnosticService.js`, `diagnosticRoutes.js` (`POST /api/diagnostic/generate`, `/evaluate`) |
| **Member 4** | `feat/roadmap-courses` | `roadmapService.js`, `youtubeService.js`, `roadmapRoutes.js` (`POST /api/roadmap/generate`, `GET /api/courses/:candidateId`) |

---

## Local Setup

### 1. Backend (`server/`)
```bash
cd server
npm install
cp .env.example .env   # Configure MONGO_URI, PORT=5000, and GEMINI_API_KEY
npm run seed           # Seeds 20 curated internships & entry-level jobs
npm run dev            # Starts Express API on http://localhost:5000
```

### 2. Frontend (`client/`)
```bash
cd client
npm install
npm run dev            # Starts Vite dev server on http://localhost:5173
```
