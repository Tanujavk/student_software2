# AI-Powered Smart Learning and Assessment System
Flat project: every source/configuration file is in this directory (no nested source folders).

## Stack
React + Vite + Tailwind CSS; Django + Django REST Framework; SQLite for local development; ReportLab PDF export; browser speech synthesis; optional Supabase JS client.

## Run on Windows
1. Install Python 3.10+ and Node.js 18+.
2. In this folder: `py -m venv .venv`
3. Activate: `.\.venv\Scripts\Activate.ps1`
4. `pip install -r requirements.txt`
5. `Copy-Item .env.example .env`
6. `py manage.py migrate`
7. `py manage.py runserver`
8. Open a second terminal in this folder: `npm install`
9. `Copy-Item .env.frontend.example .env.local`
10. `npm run dev`; open the Vite URL (normally http://localhost:5173).

Register an account in the UI. To promote an account to faculty/admin, update its role using a controlled administrative workflow before deployment.

## Honest implementation status
This is a runnable MVP foundation, not a completed production implementation of every SRS item. Content generation currently creates a structured template, not LLM-generated subject-verified notes. Questions are starter templates. Audio uses browser speech synthesis and does not create MP3 downloads. Video resources are not yet persisted. Answer evaluation is a basic keyword-based suggestion, not OCR or semantic grading. Faculty review is required before publishing content or marks.

The Supabase URL and publishable key are configured in the frontend Supabase client using environment variables. Django uses local SQLite. A publishable key is not a PostgreSQL database password; direct Django-to-Supabase-Postgres deployment needs the database connection string/password from Supabase project settings. Never expose a service-role key or database password in frontend code.

## Deployment hardening still required
Set a strong secret, DEBUG=False, trusted ALLOWED_HOSTS/CORS origins, HTTPS, managed PostgreSQL, backups, monitoring, rate limiting, real AI/OCR/TTS services, object storage and proper session/token authentication. Run `py manage.py check --deploy`. Do not use automatic suggested marks as the sole basis for high-stakes grading.
