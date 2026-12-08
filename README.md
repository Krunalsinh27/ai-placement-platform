# Campus Placement & Recruitment Management System

[![CI](https://github.com/Krunalsinh27/ai-placement-platform/actions/workflows/ci.yml/badge.svg)](https://github.com/Krunalsinh27/ai-placement-platform/actions/workflows/ci.yml)

A multi-tenant MERN platform that connects colleges, students, recruiting companies, independent analysts and prospective students in one campus hiring lifecycle. Each role gets its own secure portal. Recruiters post requirements and send drive requests to one or many colleges. TPOs approve and run the drives. Students apply with an ATS-ready resume, take timed on-platform tests, attend interviews and accept offers. Analysts and aspirants see privacy-protected placement analytics.

> **Synthetic data notice:** every demonstration account, college, company and student name that ships with this repository's seed and demo-data scripts is synthetic. It exists only for evaluation, testing and demonstration. Demo emails use the reserved `.example` domain, so nothing can reach a real inbox.

---

## Table of contents

1. [Roles and capabilities](#roles-and-capabilities)
2. [End-to-end recruitment flow](#end-to-end-recruitment-flow)
3. [Key features](#key-features)
4. [Tech stack](#tech-stack)
5. [Project structure](#project-structure)
6. [Setup and installation](#setup-and-installation)
7. [Environment variables](#environment-variables)
8. [Sample data for testing and demos](#sample-data-for-testing-and-demos)
9. [Running the app](#running-the-app)
10. [Testing and CI](#testing-and-ci)
11. [Deployment](#deployment)
12. [Security and privacy](#security-and-privacy)
13. [AI architecture and limits](#ai-architecture-and-limits)
14. [Known limitations](#known-limitations)
15. [Roadmap](#roadmap)

---

## Roles and capabilities

| Role | What they can do |
|---|---|
| **student** | Complete the academic profile (branch, CGPA, backlogs, skills). Build and manage resumes in Resume Studio. Explore eligible drives and apply with a chosen resume. Take timed on-platform tests. Join interview rooms. Track applications. Accept or decline offers. Use Mock Interview, Resume AI and the Ask AI assistant. |
| **tpo** | Training and Placement Officer. Manage the college student roster. Approve students and colleague TPOs. Review recruiter drive requests, schedule drives, freeze applicant lists, run auto-batching, track attendance. Review student resumes. Export applicants (Excel, CSV, PDF). Use analytics, placement reports and the TPO assistant. |
| **admin** | College placement director. Manages college-level settings, such as student auto-approval, and college-wide statistics. |
| **recruiter** | Register a company profile. Post job requirements. Send drive requests to one or many colleges at once. See how many students applied per college. Configure rounds (platform test, online link, offline), interview panels and slots. Rank applicants with explainable matching. Publish results and extend offers. |
| **superadmin** | Platform administrator. Approves colleges, recruiters and companies, manages analysts, monitors AI usage and platform-wide analytics. |
| **analyst** | Independent observer. Explores cross-college placement analytics, compares colleges and exports small-group-suppressed data. |
| **aspirant** | Prospective student or parent. Explores verified colleges, shortlists and compares them, and gets recommendations based on home state and preferred branches. |

---

## End-to-end recruitment flow

```mermaid
sequenceDiagram
    autonumber
    actor Recruiter
    actor TPO as College TPO
    actor Student
    participant Platform as Platform Engine
    participant Email as Email Service and Guard

    Recruiter->>TPO: Submit drive request (requirement, package, eligibility)
    TPO->>Platform: Accept request and schedule the drive
    Platform->>Student: Notification, drive listed in Eligible Drives
    Student->>Platform: Apply with a chosen resume (resume snapshot saved)
    TPO->>Platform: Freeze applicant list (close applications)
    Platform->>Platform: Create Round 1 participants and auto-split batches
    Platform-->>Email: Send round schedules to students
    Note over Student,Platform: Round 1 - online test
    Student->>Platform: Take timed test (autosave, tab-switch log, auto-submit)
    Platform->>Platform: Test window ends, round is completed, results pending
    Recruiter->>Platform: Publish results (cutoff applied)
    Platform->>Platform: Cleared candidates move to Round 2
    Note over Recruiter,Platform: Round 2 - interview
    Recruiter->>Platform: Configure panels and candidate slots
    Platform->>Student: Slot assigned, join the interview room
    Platform-->>Email: Interview reminder
    Note over Recruiter,Platform: Final selection and offers
    Recruiter->>Platform: Extend offers (package, deadline)
    Student->>Platform: Accept or decline the offer
    Platform->>Platform: Record the placement and update the application
    Platform-->>Email: Confirmation to student and recruiter
```

---

## Key features

### 1. Multi-stage recruitment pipeline
- Custom rounds: aptitude, coding, technical interview, HR interview, group discussion.
- Three delivery modes: **platform test** (built-in window and timer), **online external** (Meet, Zoom, Teams), **offline campus** (venue, panels, printable attendance PDF).
- Batch auto-splitting in enrollment order, with venue clash detection.
- Drive control: close applications and freeze the list, shortlist by cutoff, publish results and advance, allow re-tests (only while the test window is open).
- A later round opens only after the previous round's results are published.
- **Recruiter applicants-per-college breakdown:** when one requirement goes to many colleges, the recruiter sees how many students applied from each college.
- **TPO applicant export:** download the applicants of a drive as Excel, CSV or PDF for printing.

### 2. On-platform test engine
- Server-enforced timing. A student sees a test only if the round is a platform test, the student is enrolled in it (not absent or rejected) and a test window is set.
- **Test window rules:** start and end are required, end must be after start, start cannot be in the past, and the duration cannot exceed the window. The duration is suggested automatically from the window.
- A late starter's deadline is capped at the window end. The server enforces this.
- Questions are added manually or by CSV import and lock when the window opens.
- Autosave of every answer, a question palette, negative marking, and tab-switch event logging.
- **Automatic completion:** when the window ends, a scheduled job (and a lazy check on recruiter pages) auto-submits running attempts, marks non-starters absent, scores the rest against the cutoff and marks the round **Completed - results pending**. Results are never published automatically. Once completed, a round cannot be re-enrolled, re-tested or edited.
- Scores stay hidden from students until the recruiter publishes results.
- The engine provides timed attempts and client-side event detection. It does not provide webcam or biometric proctoring.

### 3. Resume Studio
- Guided wizard and editor, eight ATS-friendly templates, and a live ATS-readiness check.
- Versions with history, tailoring a resume to a specific job, and AI-assisted cover letters. All AI suggestions pass anti-hallucination validators: no invented employers, skills, dates or numbers, and metrics appear as bracketed placeholders that the student must fill in.
- Primary resume per student, archive, and Trash with restore.
- When a student applies, an immutable **resume snapshot** (including the cover letter) is stored with the application, so later edits never change what the recruiter saw.
- TPO resume review: approve or request changes, with comments.
- PDF export and template fonts (Mukta, OFL license) are bundled.

### 4. Resume AI and target-job analyzer
- PDF resume parsing (max 5 MB, `%PDF` magic-byte check) with an AI parser and a rule-based fallback. OCR fallback for scanned PDFs.
- Deterministic ATS score (0-100) over seven weighted categories: keywords and semantic evidence (35), experience fit (10), education fit (5), structure (15), quantified impact (15), action verbs (10), formatting and length (10).
- Align a resume to a campus drive or to a pasted job description (up to 8,000 characters). Missing required and preferred skills are listed.
- Bullet rewrite suggestions in XYZ/STAR format with placeholders for real numbers.
- SHA-256 caching returns repeated results instantly at zero quota cost.

### 5. Explainable applicant matching
- Deterministic ranking (0-100) from skill alignment, eligibility (CGPA, backlogs, branch, college) and evidence in projects and experience.
- Protected attributes (name, gender, religion, category, photo, college name) are excluded from every score.
- An "AI Explanation" view shows matched skills, evidence, missing skills and eligibility. Drives with no listed skills show no score instead of an unearned 100%.

### 6. Ask AI assistant (role-aware)
- A per-turn **orchestrator** (`server/services/assistant/orchestrator.js`) uses the provider's native **function calling**. The model chooses from a whitelist of tools declared per role (`toolDeclarations.js`), with up to 3 tool calls per turn. It never writes or runs database queries.
- Every tool is scoped by the caller's session: college for TPOs, company for recruiters, student profile for students. The model cannot supply or override tenant identifiers. Tool results are stripped of contact details, PII-redacted and size-capped before the model sees them.
- Answers can use retrieved knowledge documents (RAG) with source citations, and keep a sliding memory window of the last 10 messages plus a summary of older ones. Responses stream over SSE.
- A curated help knowledge base answers common how-to questions with zero AI quota. If AI is disabled, rate-limited or failing, a rule-based intent router (`intentRouter.js`, Zod-validated per role) answers from the same whitelisted tools instead.
- Scope: besides platform data and placement workflows, the assistant also answers general career, resume, interview and coding questions (see the system prompt in `orchestrator.js`).
- Prompt-injection defenses: questions are bounded to 1,500 characters, user text is PII-redacted before it is sent to the provider, tool output is treated as untrusted data, and replies are rendered with a safe Markdown component (no raw HTML, links shown as plain text).

### 6a. Suggest-only agents
Two agents watch for things that need attention and **suggest** actions. Plain code rules decide what to flag, so every suggestion can be explained from its evidence. The AI only writes wording (drafts and tips), and every AI output is validated with a fixed fallback. Neither agent acts on its own.
- **Drive Operations Agent (TPO dashboard, "Today's actions")**: flags applications closing with eligible students not applied, platform tests starting within 48 hours that have no questions or are unpublished, candidate lists not frozen after the deadline, and student accounts waiting for approval. Scans run twice a day and on demand. For reminders, the TPO reviews and can edit the drafted message, and nothing is sent until they approve. Code: `server/services/agent/driveOps*.js`, API `/api/agent`.
- **Student Career Agent (student dashboard, "Your next steps")**: flags expiring offers, interviews and tests coming up, eligible drives closing, a missing resume, and skill gaps against eligible drives, with a short AI tip for skill gaps. Suggestions are computed live per student and only dismissals are stored (for 7 days). Code: `server/services/agent/studentCareer*.js`, API `/api/student-agent`.

### 7. Mock interview
- AI-generated interview questions with rubric-based feedback, STAR-format checks and daily limits per student.

### 8. Analytics for TPOs, analysts, superadmins and aspirants
- Cross-college benchmarking with average, median and top-10% packages, trends and a compare view for up to three colleges.
- **Small-group suppression (k-anonymity, k = 5):** cohorts smaller than five students are masked in aggregate analytics and public pages.
- Excel (ExcelJS) and PDF (PDFKit) exports.
- A public placement record page, and aspirant discovery across all 36 states and union territories.

### 9. Communication and reliability
- Email queue with retries (1 s, 5 s, 30 s), permanent-failure detection and a sliding-window rate cap.
- Delivery guard: console mode for development, blocked test domains, an allowlist for dev SMTP, and no real email in tests.
- BullMQ with Redis for durable queues and scheduled jobs. Without Redis (development and test) the app falls back to in-process queues.

---

## Tech stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, Vite, React Router v6, Tailwind CSS, Lucide React, Recharts, React Hot Toast, Axios |
| Backend | Node.js 22, Express 4 (CommonJS), Mongoose 8, JSON Web Tokens, bcrypt, cookie-parser, Zod |
| AI and NLP | Groq SDK, Google Gemini REST API, retry and circuit-breaker wrapper, pdf-parse, Mammoth |
| Security | Helmet, express-mongo-sanitize, express-rate-limit, Multer with magic-byte checks, strict CORS |
| Documents | PDFKit, ExcelJS, CSV parser |
| Jobs and email | BullMQ, Redis (optional in development), node-cron, Nodemailer, Brevo HTTP API |
| Database | MongoDB 7 (indexes, unique constraints, TTL indexes, GridFS) |
| Testing and CI | Node.js test harness (41 suites), Vitest (client), GitHub Actions |
| Hosting | Render (API), Vercel (client), MongoDB Atlas |

---

## Project structure

```
.
├── client/                 React app (Vite)
│   └── src/
│       ├── pages/          Role-based pages (student, recruiter, admin, superadmin, analyst, aspirant)
│       ├── components/     Shared UI components
│       ├── context/        Auth context
│       ├── services/       API client
│       └── utils/          Helpers (session, date and time, validation)
├── server/
│   ├── controllers/        Request handlers
│   ├── models/             Mongoose models
│   ├── routes/             Express routes
│   ├── services/           Business logic (AI, resume studio, round completion, exports)
│   ├── utils/              Email, cron, queues, seed guard, helpers
│   ├── scripts/            Seed and data scripts
│   └── tests/              Automated test suites
├── .github/workflows/      CI pipeline
├── render.yaml             Render Blueprint for the API
└── README.md
```

---

## Setup and installation

### Prerequisites
- Node.js 22 recommended (CI and Render use 22)
- MongoDB 7 running locally on `localhost:27017`, or a MongoDB Atlas URI
- Git
- Redis is optional in development

### 1. Clone and install
```bash
git clone https://github.com/Krunalsinh27/ai-placement-platform.git
cd ai-placement-platform

cd server && npm install
cd ../client && npm install
cd ..
```

### 2. Configure environment files
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```
Never commit `.env` files or real keys. Use a strong, unique value for every secret.

### 3. Start the servers
```bash
# terminal 1
cd server
npm run dev            # API on http://localhost:5000

# terminal 2
cd client
npm run dev            # App on http://localhost:5173
```
Always open the app at `http://localhost:5173` (use `localhost`, not `127.0.0.1`), so the login cookie works consistently.

---

## Environment variables

### Server (`server/.env`)

| Variable | Required | Example | Description |
|---|---|---|---|
| `PORT` | No | `5000` | API port |
| `NODE_ENV` | No | `development` | `development`, `production` or `test` |
| `CLIENT_URL` | Yes | `http://localhost:5173` | Allowed CORS origin (no wildcards) |
| `FRONTEND_URL` | No | `http://localhost:5173` | Used in email links |
| `MONGO_URI` | Yes | `mongodb://127.0.0.1:27017/placement_management` | Main database |
| `MONGO_URI_TEST` | No | `mongodb://127.0.0.1:27017/placement_management_test` | Database for automated tests |
| `REDIS_URL` | Production | `redis://127.0.0.1:6379` | BullMQ queues, rate limits, schedulers. In development, leave unset (or comment it out) if no Redis is running |
| `RUN_WORKER_IN_API` | No | `true` | Run queue workers and cron inside the API process |
| `HEALTH_DETAIL_KEY` | No | random string | Enables detailed queue depth on `/api/health` via the `x-health-key` header |
| `JWT_SECRET` | Yes | 32+ random characters | Access token secret |
| `JWT_REFRESH_SECRET` | Yes | 32+ random characters | Refresh token secret |
| `COOKIE_SAMESITE` | No | `lax` | `lax`, `strict` or `none` |
| `COOKIE_SECURE` | No | `true` in production | Secure cookie flag |
| `COOKIE_DOMAIN` | No | `.example.com` | Shared parent domain (shared-site mode only) |
| `STORAGE_DRIVER` | No | `local` | `local` or `gridfs` |
| `BLOCK_PLACED_STUDENTS` | No | `false` | Block placed students from applying again |
| `DEMO_SHOW_OTP` | No | `false` | Show OTP on the verify page in development (blocked in production) |

### Email (`server/.env`)

| Variable | Example | Description |
|---|---|---|
| `EMAIL_MODE` | `console` | `console` (prints only), `smtp` or `brevo` |
| `EMAIL_PROVIDER` | `smtp` | `smtp` or `brevo` |
| `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME` | | Brevo settings |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | | SMTP settings |
| `MAIL_FROM` | `"Placement Portal" <noreply@your-domain>` | Sender header |
| `EMAIL_DEV_ALLOWLIST` | `dev@your-domain` | Recipients allowed in dev SMTP |
| `EMAIL_MAX_PER_MINUTE` | `20` | Sending rate cap |

### AI (`server/.env`)

| Variable | Example | Description |
|---|---|---|
| `AI_PROVIDER` | `none` | `groq`, `gemini`, `mock` or `none` (`mock` is blocked in production) |
| `AI_PROVIDER_CHAIN` | `groq,gemini,rules` | Failover order |
| `AI_API_KEY` | | Provider API key |
| `AI_MODEL`, `AI_MODEL_FAST` | | Main and fast model names |
| `AI_CALL_TIMEOUT_MS` | `12000` | Per-call timeout before failover |
| `SENTRY_DSN` | | Optional error tracking (keys and PII are scrubbed) |
| `AI_DAILY_CALL_CAP` | `400` | Global daily call cap |
| `AI_USER_DAILY_PARSE_CAP`, `AI_USER_DAILY_ANALYZE_CAP`, `AI_USER_DAILY_CHAT_CAP`, `AI_USER_DAILY_MOCK_CAP`, `AI_USER_DAILY_BUILDER_CAP` | `5`, `10`, `30`, `5`, `10` | Per-user daily limits |
| `AI_FEATURE_*` | `true` | Feature flags (resume parse, analyze, assistant, mock interview, resume builder, recommendations, skill gap, TPO insights) |

### Client (`client/.env`)

| Variable | Default | Description |
|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost:5000/api` | Backend API base URL |

### Redis and background jobs
- In production, `REDIS_URL` is required and the server refuses to start without it.
- In development and test, without Redis, the platform falls back to in-process queues and node-cron.
- To try durable queues locally: `docker run -d --name redis-test -p 6379:6379 redis:alpine`, then set `REDIS_URL=redis://127.0.0.1:6379`.
- On a sleeping free host (such as Render free tier) background jobs pause until traffic wakes the server. Ping `GET /api/health` every 10 minutes with an uptime monitor.

---

## Sample data for testing and demos

All sample data is synthetic and tagged so it can be removed cleanly.

| Command (run from `server`) | What it does |
|---|---|
| `npm run seed` | Original development seed (colleges, companies, students, applications, placements). Development databases only. |
| `npm run seed:superadmin` | Creates the first superadmin safely (use this in production). |
| `npm run seed:demo` / `npm run seed:demo:reset` | Small scenario dataset covering every role and feature. Idempotent. Reset removes only demo records. |
| `npm run bulk:demo` | Large, realistic dataset: about 18 colleges, 50-60 students per college, about 20 companies with recruiters, drives, applications, placements, rounds and Resume Studio data. |

Safety rules built into the demo scripts:
- They run only against a database whose name ends in `_demo`, `_dev` or `_test`, and never against the main database.
- `bulk:demo` is a dry run by default. It writes only with `--apply --confirm-db=<exact database name>` and currently targets a local MongoDB only.
- Email mode must be `console`, so no real email is sent.
- The password comes from the `DEMO_SEED_PASSWORD` environment variable (at least 12 characters). It is never stored in source code.
- Every record is tagged `isDemo: true`, so the reset command removes only demo data.

Example (PowerShell):
```powershell
$env:MONGO_URI="mongodb://127.0.0.1:27017/placement_demo_dev"
$env:DEMO_SEED_PASSWORD="<choose a strong password>"
npm --prefix server run bulk:demo                                                  # dry run
node server/scripts/bulkDemoData.js --apply --confirm-db=placement_demo_dev        # load
npm --prefix server run bulk:demo:reset -- --apply --confirm-db=placement_demo_dev # remove
```
Set these variables in the same terminal window that starts the API, so the API connects to the same database.

---

## Running the app

| Task | Command |
|---|---|
| API (dev, auto-reload) | `cd server && npm run dev` |
| Client (dev) | `cd client && npm run dev` |
| Client production build | `cd client && npm run build` |
| API (production) | `cd server && node server.js` |
| Health check | `GET /api/health` |

---

## Testing and CI

### Server
```bash
cd server
npm test               # runs all 41 suites sequentially against the test database
npm run test:fresh     # drops the test database first, then runs
npm run test:auth      # run a single suite (see package.json for all test:* scripts)
npm run ai:eval        # labeled AI evaluation harness (skill extraction, ATS invariance, routing)
```
Suites cover, among others: date and time handling, email guard and queue, authentication, colleges and tenant isolation, notifications, pipeline and delivery modes, aptitude tests, analyst, superadmin and aspirant roles, storage, deployment configuration, production guards, reports and exports, AI features, assistant, drive operations and student career agents, mock interview, resume builder, smart analytics, red-team attacks, security headers, PII masking, rate limits, queue reliability, Redis failover, seed guard and concurrency.

Tests use `MONGO_URI_TEST` (local `_test` database) and never touch the main database.

### Client
```bash
cd client
npm test -- --run      # Vitest
npm run build          # production build check
```

### Continuous integration
`.github/workflows/ci.yml` runs on every push and pull request. It starts a MongoDB 7 service container, uses Node 22, installs with `npm ci`, runs the server tests and the AI evaluation harness, and builds the client.

---

## Deployment

- **API:** Render, configured by `render.yaml` (health check `/api/health`).
- **Client:** Vercel, with `client/vercel.json` for React Router deep links.
- **Database and files:** MongoDB Atlas. Resumes are stored in GridFS (`STORAGE_DRIVER=gridfs`), so Render's ephemeral disk is not a problem.
- **Email:** Brevo HTTPS API or SMTP.
- **First admin:** run `npm run seed:superadmin` once. Do not seed demo data in production.

### Cookies and login across domains
The refresh token is an httpOnly cookie. Two supported setups:

1. **Cross-site (Vercel + Render on different domains):** `COOKIE_SAMESITE=none`, `COOKIE_SECURE=true`, leave `COOKIE_DOMAIN` unset, set `CLIENT_URL` to the exact client origin. Some browsers (notably Safari) restrict third-party cookies, so sessions may not persist.
2. **Shared domain (recommended for production):** serve the client at `app.your-domain` and the API at `api.your-domain`, with `COOKIE_DOMAIN=.your-domain`, `COOKIE_SAMESITE=lax`, `COOKIE_SECURE=true`. Cookies are first-party and work in all browsers.

### Pre-launch checklist
- Rotate every secret that has ever been shared or committed (database password, JWT secrets, email keys, AI keys).
- Make sure no default or demo accounts exist in the production database.
- Back up the database before running any data migration.
- Confirm required indexes exist in Atlas (unique primary-resume index, TTL indexes).
- Set a strong, unique password for the superadmin.
- Configure an uptime monitor for `/api/health` if the host sleeps.

---

## Security and privacy

- **Authentication:** 15-minute access tokens kept in memory only. Refresh tokens last 7 days, are stored hashed (SHA-256) and rotated, and are revoked on logout and password reset. Five failed logins lock the account for 15 minutes.
- **Authorization and tenancy:** role-based access on every route. TPOs and admins see only their college. Recruiters see only their company. Students see only their own data. Authorization is checked before business-state checks, so unauthorized callers always get 403.
- **Approvals:** new recruiters and colleges stay unapproved until a superadmin verifies them. Unapproved or unverified accounts cannot use the platform.
- **Resume access control:** files are served only through authenticated routes (owner, same-college TPO, recruiter with an application, superadmin).
- **HTTP hardening:** Helmet, NoSQL-injection sanitizing, strict CORS, request size limits and rate limits on public routes.
- **Startup validation:** the server refuses to start in production without strong secrets and Redis.
- **Privacy:** personal identifiers are stripped before any text goes to an AI provider. AI telemetry logs contain no personal data and no resume text, and expire after 30 days. Analytics suppress groups smaller than five.
- **Demo-data safety:** demo scripts never run against the main database, never send email, and never store the password in code.

---

## AI architecture and limits

### Resilience
- **Provider fallback chain** (`AI_PROVIDER_CHAIN`, default `groq,gemini,rules`) falls back to a rule-based engine when providers fail.
- **Circuit breaker:** three consecutive failures open a provider for 60 seconds, then a single trial request probes it.
- **Timeouts and backoff:** each call has a timeout (`AI_CALL_TIMEOUT_MS`) and retries use exponential backoff with jitter.
- **Heavy jobs** (resume parsing, job analysis, mock interview scoring) run in BullMQ queues, and the client polls for status.
- **Telemetry:** sanitized call logs (latency, tokens, cost estimate) and an AI observability dashboard for superadmins.
- **Feature flags:** every AI feature can be switched off with environment variables.

### Daily quotas
Global and per-user daily caps are stored in MongoDB (parse, analyze, chat, mock interview, resume builder). Curated help answers use no quota.

### Deterministic vs generative
- Scores, rankings, eligibility checks and at-risk flags are deterministic code, not AI output. Generative models never produce numeric candidate scores.
- AI is used for text extraction, paraphrasing, interview feedback, assistant answers with tool calling, and drafting reminder and tip wording for the suggest-only agents.
- Resume tailoring never invents employers, skills, dates or metrics. Suggested numbers are placeholders that students must replace with real figures.
- Learning plans use curated resources or generic resource types, not made-up links.

### Input bounds
Resume PDFs up to 5 MB, pasted job descriptions up to 8,000 characters, assistant questions up to 1,500 characters (300 in the rule-based fallback router), and a sliding memory window of the last 10 messages.

---

## Known limitations

- **No AI proctoring:** the test engine logs tab switches and enforces timing, but has no webcam, audio or biometric checks.
- **Resume uploads:** PDF only, up to 5 MB. Low-quality scans may reduce OCR accuracy.
- **Free-tier hosting:** background jobs pause while the server sleeps. Use an uptime ping or a paid plan.
- **Cross-site cookies:** sessions can be unreliable in browsers that block third-party cookies unless the client and API share a parent domain.
- **Cron-based completion:** round completion depends on the scheduled job and recruiter-page checks, so on a sleeping host a round may finish a little after its window ends. Students still see the correct window status because it comes from the clock.
- **Demo-data loader:** `bulk:demo` targets a local MongoDB only.

---

## Roadmap

- Pooled and walk-in drives across several colleges.
- Alumni interview-experience repository.
- Containerization (Dockerfile and Helm charts) and separate workers for PDF and Excel generation.
- Bulk demo-data loading into a dedicated cloud demo database.
