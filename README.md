# NextCode

**A sheet-first, multilingual DSA placement-prep platform** — upload your existing practice sheet, solve matched problems in **C++, Java, Python, and JavaScript** inside an isolated sandbox, and prove you understand the algorithm when constraints change.

![Build Status](https://img.shields.io/badge/Build-v1.0%20MVP%20Complete-16a34a?style=flat-square)
![Frontend](https://img.shields.io/badge/Frontend-React%2018%20%7C%20TypeScript%20%7C%20Monaco-0ea5e9?style=flat-square)
![Backend](https://img.shields.io/badge/Backend-FastAPI%20%7C%20SQLAlchemy%20%7C%20PostgreSQL-2563eb?style=flat-square)
![Sandbox](https://img.shields.io/badge/Runner-Judge0%20Docker%20(Isolated)-f59e0b?style=flat-square)

---

## Why NextCode?

Most DSA platforms force students to abandon their existing Striver/NeetCode/college spreadsheets and reward memorizing solutions. **NextCode** keeps your sheet at the center:

- **Keep Your Existing Sheet:** Upload `.xlsx` or `.csv`, map columns once, and preserve original sheet order with persistent status & notes.
- **One Workspace, 4 Languages:** Solve verified bank problems in **C++, Java, Python, and JavaScript** with auto-saved per-language drafts and consistent I/O drivers.
- **Diagnosis Over Guesswork:** Wrong Answers reveal failing cases, step-by-step dry runs, and Monaco line-selection doubts; Accepted solutions compare your complexity & trade-offs (with **English / Hinglish** toggle).
- **Interview Twist & "Break My Code":** Test untagged pattern transfer (Twist 1) and constraint adaptation (Twist 2) where students predict failure and run counterexamples to break the old algorithm.
- **Teacher Concept Insights:** Track class mastery across *Base Solved → Pattern Recognized → Condition Adapted* and pinpoint the weakest concept.

---

## System Architecture

```mermaid
flowchart LR
    UI["React + TypeScript + Monaco Editor"] -->|"/api/* (Vite Proxy)"| API["FastAPI Backend"]
    API -->|"SQLAlchemy ORM"| DB[("PostgreSQL")]
    API -->|"Base64 REST (Isolated)"| J0["Judge0 Docker Runner"]
    J0 -->|"Sandboxed Workers"| LANGS["C++ · Java · Python · JS"]
```

---

## Implemented Modules (v1.0 MVP)

| Module | Status | What Is Built |
| :--- | :---: | :--- |
| **Sheet Parser (`.xlsx` / `.csv`)** | ✅ Complete | Header preview, first 5 rows, UTF-8 BOM & delimiter sniffing, 5 tricky-sheet edge guards |
| **Column Mapping & Tracker** | ✅ Complete | Order-preserved topic grouping, search/status/topic filters, refresh-safe notes & status |
| **Problem Bank & Matcher** | ✅ Complete | URL slug + normalized title matching (`minimum-size-subarray-sum`), unmatched link+notes fallback |
| **Monaco Editor & 4-Lang Drafts** | ✅ Complete | C++, Java, Python, JS starter code + debounced DB draft persistence |
| **Judge0 Runner & 4-Lang Submit** | ✅ Complete | Separate Docker Compose stack, live `/languages` discovery, 4-language drivers, `Run` & `Submit` grading |
| **WA Dry-Run, Line Doubt & Review** | ✅ Complete | Interactive pointer dry-run stepper, Monaco line-select doubt, Python AST/loop-heuristic review (`EN`/`Hinglish`) |
| **Interview Twist & Break My Code** | ✅ Complete | Twist 1 (untagged story) + Twist 2 (prediction gate + Judge0 counterexample runner) |
| **Revision & Teacher Dashboard** | ✅ Complete | Rule-based Next Revision task + Student/Teacher switcher with 3-stage class mastery matrix |

### Future Roadmap (Post-MVP)
- LLM integration for free-form code explanations and dynamic dry runs
- Multi-problem verified bank expansion & automated twist authoring
- Real JWT/OAuth authentication & external platform sync

---

## Core API Endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/health` | Live API + PostgreSQL (`SELECT 1`) readiness check |
| `POST` | `/sheets/preview` | Parse `.xlsx` / `.csv`, return headers, 5 preview rows & column hints |
| `POST` | `/sheets/import` | Persist mapped sheet & ordered rows to PostgreSQL |
| `GET` / `GET` | `/sheets`, `/sheets/{sheet_id}` | List saved sheets & restore rows in original order |
| `PATCH` | `/sheets/rows/{row_id}` | Update row status (`todo` / `attempted` / `solved`) and notes |
| `GET` / `PUT` | `/problems/{slug}`, `/problems/{slug}/drafts/{lang}` | Fetch verified problem & auto-save 4-language drafts |
| `POST` | `/problems/{slug}/dry-run`, `/doubt`, `/review` | Curated dry-run trace, line-select doubt, and Accepted approach review |
| `GET` / `POST` | `/execute/languages`, `/run`, `/submit` | Judge0 language check, custom `Run`, and hidden-test `Submit` grading |
| `GET` / `POST` | `/learning/twists/{slug}`, `/twist1`, `/break-my-code` | Interview Twists + Break My Code counterexample verification |
| `GET` / `POST` | `/learning/revision/{slug}`, `/teacher/insights`, `/teacher/seed-demo` | Rule-based next revision & Teacher 3-stage mastery insights |

---

## Quick Start (Local Development)

### 1. Prerequisites
- Python `3.10+`, Node.js `18+`
- PostgreSQL `16` (database: `nextcode_db`)
- Docker Desktop (for isolated Judge0 execution runner)

### 2. Configure Environment
```powershell
Copy-Item .env.example .env
# Update DATABASE_URL in .env with your PostgreSQL password
```

### 3. Start Judge0 Runner (Separate Containers)
```powershell
cd judge0
docker compose up -d
```

### 4. Start Backend (FastAPI)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

### 5. Start Frontend (React + Vite)
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

### 6. Run Test Suite
```powershell
cd backend
$env:PYTHONPATH="."
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```
