# Talent Bridge

AI-powered hiring automation platform. Processes candidate applications through a multi-agent AI review pipeline and delivers structured insights to recruiters.

## Prerequisites

- Node.js 20+
- Python 3.11+
- Docker Desktop

## Local Setup

### 1. Start infrastructure

```bash
docker compose up -d
```

This starts PostgreSQL 14 (port 5432) and Redis 7 (port 6379).

### 2. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Opens on http://localhost:5173

### 3. API

```bash
cd api
cp .env.example .env
npm install
npm run dev
```

Verify: `curl http://localhost:3000/healthz`

### 4. AI Pipeline

```bash
cd ai-pipeline
python3 -m venv .venv
source .venv/bin/activate
cp .env.example .env
pip install -r requirements.txt
uvicorn src.main:app --reload
```

Verify: `curl http://localhost:8000/healthz`

## Project Structure

```
Talent_Bridge/
  InfraOps/       Azure Bicep infrastructure (managed by DevOps)
  frontend/       React + TypeScript + Tailwind
  api/            Fastify + TypeScript (modular monolith)
  ai-pipeline/    FastAPI + Python (AI processing service)
```

## Database

Schema files are in `api/src/db/`. Docker compose auto-runs these on first start:

- `master/schema.sql` - Tenant registry, branding, billing
- `tenant/schema.sql` - Per-tenant tables (users, jobs, candidates, applications, AI reports)

## Environment Variables

Each service has a `.env.example` file. Copy it to `.env` before running. Local dev credentials match the docker-compose defaults.

Production secrets are managed via Azure Key Vault.
