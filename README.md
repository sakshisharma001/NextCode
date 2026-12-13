# NextCode

**A sheet-first, multilingual DSA placement-prep platform** — upload your existing practice sheet, solve matched problems in **C++, Java, Python, and JavaScript** inside an isolated sandbox, and prove you understand the algorithm when constraints change.

![Build Status](https://img.shields.io/badge/Build-Active%20Development%20(Day%206%2F14)-2563eb?style=flat-square)
![Frontend](https://img.shields.io/badge/Frontend-React%2018%20%7C%20TypeScript%20%7C%20Monaco-0ea5e9?style=flat-square)
![Backend](https://img.shields.io/badge/Backend-FastAPI%20%7C%20SQLAlchemy%20%7C%20PostgreSQL-16a34a?style=flat-square)
![Sandbox](https://img.shields.io/badge/Runner-Judge0%20Docker%20(Isolated)-f59e0b?style=flat-square)

---

## Why NextCode?

Most DSA platforms force students to abandon their existing Striver/NeetCode/college spreadsheets and reward memorizing solutions. **NextCode** keeps your sheet at the center:

- **Keep Your Existing Sheet:** Upload `.xlsx` or `.csv`, map columns once, and preserve original sheet order with persistent status & notes.
- **One Workspace, 4 Languages:** Solve verified bank problems in **C++, Java, Python, and JavaScript** with auto-saved per-language drafts.
- **Isolated Execution:** Untrusted code runs inside a separate **Judge0** Docker sandbox — never inside the FastAPI web process.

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

## Live Progress & Feature Status

| Module | Status | What Works Today |
| :--- | :---: | :--- |
| **Sheet Parser (`.xlsx` / `.csv`)** | ✅ Working | Header preview, first 5 rows, UTF-8 BOM & delimiter sniffing, corrupt-file guards |
| **Column Mapping & Tracker** | ✅ Working | Order-preserved topic grouping, search/status/topic filters, refresh-safe notes & status |
| **Problem Bank & Matcher** | ✅ Working | URL slug + normalized title matching (`minimum-size-subarray-sum`), unmatched link+notes fallback |
| **Monaco Editor & 4-Lang Drafts** | ✅ Working | C++, Java, Python, JS starter code + debounced DB draft persistence |
| **Judge0 Runner Integration** | ✅ Working | Separate Docker Compose stack, live `/languages` discovery, `POST /execute/run` |
| **4-Lang Drivers & `Submit`** | 🚧 Next | Normalized I/O wrappers + hidden test case grading |
| **Diagnosis & Interview Twist** | 🚧 Planned | WA dry-run stepper, line-select doubt, Accepted trade-offs, *"Break My Code"* |
| **Teacher Concept Insights** | 🚧 Planned | Sheet assignment + class mastery breakdown (Base / Pattern / Adapted) |

---

## Core API Endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/health` | Live API + PostgreSQL (`SELECT 1`) readiness check |
| `POST` | `/sheets/preview` | Parse `.xlsx` / `.csv`, return headers, 5 preview rows & column hints |
| `POST` | `/sheets/import` | Persist mapped sheet & ordered rows to PostgreSQL |
| `GET` | `/sheets` | List saved sheets with solved counts |
| `GET` | `/sheets/{sheet_id}` | Restore sheet rows in original order |
| `PATCH` | `/sheets/rows/{row_id}` | Update row status (`todo` / `attempted` / `solved`) and notes |
| `GET` | `/problems/{slug}` | Fetch verified problem details, 4-language starter code & saved drafts |
| `PUT` | `/problems/{slug}/drafts/{language}` | Auto-save editor draft per problem and language |
| `GET` | `/execute/languages` | Verify live C++, Java, Python, JS availability on Judge0 |
| `POST` | `/execute/run` | Run code with custom/sample stdin on isolated Judge0 container |

---

## Quick Start (Local Development)

### 1. Configure Environment
```powershell
Copy-Item .env.example .env
# Update DATABASE_URL in .env with your local PostgreSQL credentials
```

### 2. Start Backend (FastAPI)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

### 3. Start Frontend (React + Vite)
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

### 4. Start Judge0 Runner (Separate Docker Stack)
```powershell
cd judge0
docker compose up -d
```

### 5. Run Test Suite
```powershell
cd backend
$env:PYTHONPATH="."
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```
