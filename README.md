# SkillExtractor 3D

**Live App:** [https://skillextractor-two.vercel.app](https://skillextractor-two.vercel.app)  
**Repository:** [https://github.com/Rachana-ht2007/skill_extractor](https://github.com/Rachana-ht2007/skill_extractor)[cite: 4, 5]

**SkillExtractor 3D** is a full-stack talent intelligence and job-description (JD) skill extraction web application built with React, Vite, Tailwind CSS, Three.js, Supabase, and the Google GenAI SDK. Designed for recruiters, hiring teams, and candidates, it transforms unstructured job descriptions—across pasted text, PDFs, DOCX documents, and images—into structured skill priorities with verbatim source evidence, side-by-side role comparisons, interactive 3D visuals, saved history, and exportable PDF/DOCX reports[cite: 4, 5].

---

## Key Features & Practical Uses

* **Structured Single-JD Skill Extraction:** Separates role requirements into **Non-Negotiables** (mandatory must-haves), **Negotiables** (preferred or nice-to-have skills), and **Soft Skills** (behavioral, communication, collaboration, and leadership traits), pairing every extracted skill with an **evidence quote** from the source material.
* **Side-by-Side Role Comparison (`Compare 2 JDs`):** Compares Job Description A and Job Description B from text or uploaded files, computes a role overlap percentage (`0–100`), generates a summary verdict, and separates shared competencies from skills unique to JD A or JD B with supporting evidence.
* **Multi-Format Input & Quick Samples:** Accepts pasted job description text alongside attached **PDF**, **DOCX**, and **image** files (`PNG`, `JPG`/`JPEG`, `WEBP`, `GIF`, `HEIC`/`HEIF`), and includes built-in **Sample Job Descriptions** (`sampleJds.js`) for instant evaluation and demos.
* **Interactive 3D Visual Presentation:** Renders an interactive **3D Skill Orb** (`SkillOrb3D.jsx`) to give the workspace a modern visual centerpiece alongside structured analytical views.
* **Resilient AI Extraction Pipeline:** Uses schema-enforced structured JSON outputs (`SINGLE_EXTRACTION_SCHEMA` and `COMPARE_EXTRACTION_SCHEMA`) with retry backoff (`600ms`, `1500ms`) and automatic model fallback across `gemini-4-hydrogen`, `gemini-2.5-flash`, and `gemini-2.5-flash-lite` to handle transient high-demand `503` spikes reliably.
* **Authentication, Saved History & Report Export:** Integrates **Supabase** (`supabase.js`) for authentication and persistent extraction history, and **Report Export** (`exportReports.js`) to save structured findings as **PDF** or **DOCX** files.
* **Demo & Evaluation Walkthrough:** Open the live app or local workspace (`main.jsx` -> `App.jsx`), load a preset from `sampleJds.js` or paste/upload a job description, run single extraction or two-JD comparison, inspect the 3D orb (`SkillOrb3D.jsx`) and evidence quotes, check saved history in Supabase, and export the final report to **PDF** or **DOCX** (`exportReports.js`).
* **Future Enhancements:** Planned roadmap items include resume-to-JD skill gap scoring, multi-JD batch screening with CSV/JSON export, role-template libraries, and deeper team collaboration workflows.

---

## System Architecture & Data Flow

The application follows a modular client-to-serverless architecture across workspace UI, AI extraction, persistence, and export layers[cite: 5]:

1. **Workspace Entry & UI (`main.jsx` & `App.jsx`):** A **Recruiter** opens the app through `main.jsx`, which renders the main **Job Analysis Workspace** (`App.jsx`) and loads preset examples via `sampleJds.js`.
2. **Visual Presentation (`SkillOrb3D.jsx`):** Renders the interactive 3D orb visual alongside the skill extraction and comparison interface.
3. **Extraction & Comparison (`api/extract.js` & `extractionSchemas.js`):** `App.jsx` posts single or comparison analysis payloads (text and normalized base64 file parts) to `/api/extract`. The serverless handler selects `SINGLE_EXTRACTION_SCHEMA` or `COMPARE_EXTRACTION_SCHEMA`, requests structured JSON from Gemini via `@google/genai` with retry and model fallback logic, and returns the parsed result to `App.jsx`.
4. **Persistence & Auth (`supabase.js`):** Handles authentication and reads/writes saved extraction records in Supabase.
5. **Report Export (`exportReports.js`):** Formats extracted or compared skill reports into downloadable **PDF** or **DOCX** documents[cite: 5].

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React, Vite, Tailwind CSS, Three.js (`SkillOrb3D.jsx`) |
| **AI & Structured Output** | `@google/genai`, Gemini API (`gemini-4-hydrogen` primary with `gemini-2.5-flash` and `gemini-2.5-flash-lite` fallback), JSON Response Schemas |
| **Backend / Serverless** | Vercel Serverless Functions (`api/extract.js`) |
| **Database & Auth** | Supabase (`supabase.js`) |
| **Document Export** | Client-side PDF & DOCX report generation (`exportReports.js`)[cite: 5] |

---

## Project Structure

```text
skill_extractor/
├── api/
│   └── extract.js                  # Serverless POST endpoint with schema enforcement, retry & fallback
├── src/
│   ├── components/
│   │   └── SkillOrb3D.jsx          # Interactive 3D visual orb component
│   ├── data/
│   │   └── sampleJds.js            # Preset sample job descriptions for quick testing
│   ├── lib/
│   │   └── supabase.js             # Supabase client and auth/history helpers
│   ├── schemas/
│   │   └── extractionSchemas.js    # Structured JSON schemas for single & comparison modes
│   ├── utils/
│   │   └── exportReports.js        # PDF and DOCX report export utilities
│   ├── App.jsx                     # Main Job Analysis Workspace (single & compare modes)
│   └── main.jsx                    # Application entry point
└── package.json

## Local Setup & Running Instructions

### 1. Clone and Install Dependencies

```bash
git clone [https://github.com/Rachana-ht2007/skill_extractor.git](https://github.com/Rachana-ht2007/skill_extractor.git)
cd skill_extractor
npm install

2. Configure Environment Variables
New-Item -Path .env.local -ItemType File -Force
@'
GEMINI_API_KEY=your_gemini_api_key
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
'@ | Set-Content -Path .env.local -Encoding UTF8

3. Run Locally
Bash
npx vercel dev
