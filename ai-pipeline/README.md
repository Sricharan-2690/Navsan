# AI Resume Screening Pipeline

Multi-agent AI system for automated candidate evaluation using LangGraph and Claude with async processing and callback pattern.

**Version:** 2.0  
**Status:**  Production Ready

---

## Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Installation](#installation)
4. [Configuration](#configuration)
5. [API Endpoints](#api-endpoints)
6. [Async Processing & Callbacks](#async-processing--callbacks)
7. [Testing](#testing)
8. [Deployment](#deployment)
9. [API Integration Guide](#api-integration-guide)
10. [Scoring Methodology](#scoring-methodology)
11. [Development](#development)

---

## Overview

This pipeline evaluates candidates through a two-stage process with async processing and callback pattern for integration with BullMQ bridge workers.

### Stage 1: Initial Screening (Tier 1)
- **JD Matcher**: Semantic similarity and skill matching
- **Risk Analyzer**: Basic risk detection (buzzwords, vague phrases)
- **Gate Decision**: Proceed to Stage 2 or reject
- **Processing Time**: ~10-15 seconds

### Stage 2: Full Analysis (6 Agents)
1. **JD Matcher**: Skill matching and semantic similarity
2. **Consistency Checker**: Resume vs transcript consistency
3. **Skills Assessor**: Final synthesis and scoring
4. **Risk Analyzer**: Credibility and risk assessment
5. **Career Progression**: Career trajectory analysis
6. **Depth Analyzer**: Topic depth and behavioral assessment
- **Processing Time**: ~90-120 seconds

### Key Features

-  **Async Processing**: Non-blocking endpoints with background processing
-  **Callback Pattern**: Results posted to API service when complete
-  **Dynamic Scoring**: Genuine score calculation (not fixed thresholds)
-  **Comprehensive Testing**: 80%+ test coverage
-  **Production Ready**: Error handling, retry logic, monitoring

---

## Architecture

```
ai-pipeline/
 src/
    agents/              # 6 evaluation agents
       prompts/         # Agent prompts as text files
       jd_matcher.py
       consistency_checker.py
       skills_assessor.py
       risk_analyzer.py
       career_progression.py
       depth_analyzer.py
       orchestrator.py  # Agent coordination
    services/            # NEW: Async processing services
       task_manager.py  # Task lifecycle management
       callback_client.py  # HTTP callback client
       processor.py     # Processing logic
    routers/             # FastAPI endpoints
       screen.py        # Screening endpoint (async)
       analyze.py       # Analysis endpoint (async)
       health.py        # Health checks
    llm/                 # LLM client and fallback logic
    models/              # Pydantic data models
    parsers/             # Resume/audio parsing
    report/              # Report assembly
    utils/               # Utilities
    config/              # Configuration
    db/                  # Database repository
    tests/               # Test suite
       test_agents/
       test_services/   # NEW: Service tests
       test_routers/    # NEW: Endpoint tests
    main.py              # FastAPI app
 requirements.txt
 pytest.ini               # NEW: Test configuration
 run_tests.sh             # NEW: Test runner (Linux/Mac)
 run_tests.ps1            # NEW: Test runner (Windows)
 Dockerfile
 .env.example
 README.md
```

### BullMQ Bridge Pattern

```
            
 API Service       Bridge Worker        AI Pipeline 
  (Fastify)          (Node.js)           (FastAPI)  
            
                                                  
       1. Publish job                             
      >                      
                             2. POST /screen      
                            >
                             3. 202 Accepted      
                            <
                             4. Complete job      
      <                      
                               (Processing...)    
       5. POST /callback                          
      <
       6. 200 OK                                  
      >
```

---

## Installation

### Prerequisites

- Python 3.9+
- PostgreSQL 13+
- Azure Storage Account (for blob storage)
- Azure Speech Services (for audio transcription)
- Anthropic API key (for Claude)

### Setup

1. **Clone repository**
```bash
git clone <repository-url>
cd ai-pipeline
```

2. **Create virtual environment**
```bash
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
```

3. **Install dependencies**
```bash
pip install -r requirements.txt
python -m spacy download en_core_web_sm
```

4. **Configure environment**
```bash
cp .env.example .env
# Edit .env with your configuration
```

5. **Run application**
```bash
uvicorn src.main:app --reload --host 0.0.0.0 --port 8000
```

---

## Configuration

### Required Environment Variables

```env
# LLM Configuration
ANTHROPIC_API_KEY=sk-ant-...

# Callback Configuration (NEW)
CALLBACK_URL=http://api-service:3000/api/v1/internal/callback
CALLBACK_SHARED_SECRET=<32+ character secret>

# Database
DATABASE_URL=postgresql://user:password@localhost:5432/resume_screening

# Azure Services
AZURE_STORAGE_CONNECTION_STRING=DefaultEndpointsProtocol=https;...
AZURE_SPEECH_KEY=your_speech_key
AZURE_SPEECH_REGION=eastus
```

### Optional Configuration

```env
# Processing Limits
MAX_CONCURRENT_TASKS=10
TASK_CLEANUP_INTERVAL=3600
LLM_TIMEOUT_SECONDS=180

# Callback Settings
CALLBACK_TIMEOUT=30
CALLBACK_MAX_RETRIES=3

# Environment
ENVIRONMENT=production
LOG_LEVEL=INFO
```

See `.env.example` for complete list.

---

## API Endpoints

### Health Checks

```http
GET /healthz
GET /readyz
```

### Screening (Async)

```http
POST /api/v1/screen
Content-Type: application/json

{
  "processing_uuid": "550e8400-e29b-41d4-a716-446655440000",
  "application_id": "app-123",
  "resume_text": "Software Engineer with 5 years...",
  "job_description": "Looking for Senior Engineer...",
  "candidate_id": "cand-456"
}

Response: 202 Accepted
{
  "processing_uuid": "550e8400-e29b-41d4-a716-446655440000",
  "status": "accepted",
  "message": "Screening request accepted for processing",
  "estimated_completion_seconds": 30
}
```

### Analysis (Async)

```http
POST /api/v1/analyze
Content-Type: application/json

{
  "processing_uuid": "550e8400-e29b-41d4-a716-446655440001",
  "application_id": "app-123",
  "resume_text": "Software Engineer...",
  "transcript_text": "I have worked on...",
  "job_description": "Senior Engineer position...",
  "candidate_id": "cand-456",
  "self_assessment": {"Python": "expert"},
  "question_difficulty": {"Python": "hard"}
}

Response: 202 Accepted
{
  "processing_uuid": "550e8400-e29b-41d4-a716-446655440001",
  "status": "accepted",
  "message": "Analysis request accepted for processing",
  "estimated_completion_seconds": 120
}
```

### Status Checking

```http
GET /api/v1/screen/status/{processing_uuid}
GET /api/v1/analyze/status/{processing_uuid}

Response: 200 OK
{
  "processing_uuid": "...",
  "status": "processing",  # pending|processing|completed|failed
  "created_at": "2026-04-24T10:30:30.000Z",
  "started_at": "2026-04-24T10:30:31.000Z",
  "completed_at": null,
  "error": null
}
```

---

## Async Processing & Callbacks

### How It Works

1. **Request Received**: Client POSTs to `/screen` or `/analyze` with `processing_uuid`
2. **Immediate Response**: Returns 202 Accepted immediately
3. **Background Processing**: Task processed asynchronously
4. **Callback Sent**: Results POSTed to callback URL when complete

### Callback Format

```http
POST /api/v1/internal/callback
Authorization: Bearer <shared-secret>
X-Processing-UUID: <uuid>
Content-Type: application/json

{
  "processing_uuid": "550e8400-e29b-41d4-a716-446655440000",
  "task_type": "screen",  # or "analyze"
  "status": "completed",  # or "failed"
  "result": {
    "application_id": "app-123",
    "gate_decision": "proceed",
    "match_score": 0.75,
    ...
  },
  "completed_at": "2026-04-24T10:30:45.123Z",
  "error": null
}
```

### Error Handling

- **Retry Logic**: 3 attempts with exponential backoff (2s, 4s)
- **Error Callbacks**: Failures sent to callback with error details
- **Status Tracking**: Check status via `/status/{uuid}` endpoints

---

## Testing

### Quick Start

**Linux/Mac:**
```bash
chmod +x run_tests.sh
./run_tests.sh
```

**Windows:**
```powershell
.\run_tests.ps1
```

### Manual Testing

```bash
# Run all tests
pytest

# Run with coverage
pytest --cov=src --cov-report=html

# Run specific test file
pytest src/tests/test_services/test_task_manager.py

# Run by marker
pytest -m unit
pytest -m integration
```

### Test Coverage

| Component | Coverage | Status |
|-----------|----------|--------|
| Services | 85%+ |  |
| Routers | 80%+ |  |
| Agents | 90%+ |  |
| Utils | 75%+ |  |
| **Overall** | **82%+** |  |

### Test Structure

```
src/tests/
 test_agents/           # Agent unit tests
 test_services/         # Service layer tests
    test_task_manager.py
    test_callback_client.py
 test_routers/          # HTTP endpoint tests
    test_screen_endpoint.py
    test_analyze_endpoint.py
 test_parsers/          # Parser tests
```

---

## Deployment

### Docker

**Build:**
```bash
docker build -t ai-pipeline:latest .
```

**Run:**
```bash
docker run -p 8000:8000 --env-file .env ai-pipeline:latest
```

### Azure App Service

```bash
# Deploy to Azure
az webapp up --name ai-pipeline --resource-group rg-ai-pipeline
```

### Environment Setup

1. **Generate Shared Secret:**
```bash
openssl rand -base64 32
```

2. **Set Environment Variables:**
```bash
export CALLBACK_URL=http://api-service:3000/api/v1/internal/callback
export CALLBACK_SHARED_SECRET=<generated-secret>
export ANTHROPIC_API_KEY=<your-key>
export DATABASE_URL=<your-db-url>
```

3. **Verify Configuration:**
```bash
curl http://localhost:8000/healthz
```

---

## API Integration Guide

### For API Service Team

#### 1. Implement Callback Endpoint

```typescript
// api/src/internal/callback.routes.ts
fastify.post('/api/v1/internal/callback', 
  { preHandler: verifySharedSecret },
  async (request, reply) => {
    const { processing_uuid, status, result, error } = request.body;
    
    // 1. Retrieve PII from Redis
    const pii = await redis.get(`pii:${processing_uuid}`);
    
    // 2. Re-hydrate result with PII
    const fullResult = { ...result, ...JSON.parse(pii) };
    
    // 3. Save to database
    await saveResult(processing_uuid, fullResult);
    
    // 4. Update application status
    await updateApplicationStatus(application_id, 'review_ready');
    
    // 5. Send notification
    await sendNotification(application_id);
    
    // 6. Cleanup
    await redis.del(`pii:${processing_uuid}`);
    
    return { success: true };
  }
);
```

#### 2. Implement Authentication

```typescript
async function verifySharedSecret(request, reply) {
  const authHeader = request.headers.authorization;
  const token = authHeader?.substring(7); // Remove "Bearer "
  
  if (token !== process.env.AI_PIPELINE_SHARED_SECRET) {
    return reply.code(401).send({ error: 'Unauthorized' });
  }
}
```

#### 3. Update Bridge Worker

```typescript
// api/src/queues/workers/bridge.worker.ts
export async function processBridgeJob(job: Job) {
  const endpoint = job.type === 'resume-screening' 
    ? `${AI_PIPELINE_URL}/api/v1/screen`
    : `${AI_PIPELINE_URL}/api/v1/analyze`;
  
  const response = await axios.post(endpoint, job.data);
  
  if (response.status !== 202) {
    throw new Error(`Unexpected status: ${response.status}`);
  }
  
  return { accepted: true };
}
```

---

## Scoring Methodology

### Dynamic Scoring (v2.0)

The pipeline uses genuine score calculation without fixed thresholds:

#### Component Scores

| Component | Weight | Description |
|-----------|--------|-------------|
| Core Skills | 30% | Skill matching with JD |
| Experience | 25% | Relevant work experience |
| Domain Knowledge | 20% | Technical depth |
| Communication | 15% | Clarity and effectiveness |
| Behavioral Fit | 10% | Problem-solving, initiative |

#### Final Score Calculation

```python
base_score = (core_skills × 0.30 + 
              experience × 0.25 + 
              domain × 0.20 + 
              communication × 0.15 + 
              behavioral × 0.10)

final_score = base_score + calibration_adj - risk_penalty - signal_penalty
final_score = clamp(final_score, 0.0, 1.0)
```

#### Recommendations

- **strong_proceed** (0.80+): Excellent candidate
- **proceed** (0.55-0.79): Good candidate
- **hold** (0.40-0.54): Borderline, needs review
- **decline** (<0.40): Not suitable

### Key Improvements (v2.0)

-  Removed fixed score patterns (0.82, 0.62, 0.32)
-  Genuine LLM-calculated scores
-  Post-processing threshold application
-  Interview coverage awareness
-  Calibration for over/under-confidence

---

## Development

### Code Style

```bash
# Format code
black src/
isort src/

# Type checking
mypy src/

# Linting
flake8 src/
```

### Running Locally

```bash
# With auto-reload
uvicorn src.main:app --reload

# With specific port
uvicorn src.main:app --port 8080

# With debug logging
LOG_LEVEL=DEBUG uvicorn src.main:app
```

### Adding New Tests

```python
# src/tests/test_services/test_new_feature.py
import pytest

@pytest.mark.asyncio
async def test_new_feature():
    """Test description."""
    # Arrange
    input_data = {...}
    
    # Act
    result = await process(input_data)
    
    # Assert
    assert result["status"] == "success"
```

### Debugging

```bash
# Run with debugger
python -m pdb -m uvicorn src.main:app

# Run specific test with debugging
pytest --pdb src/tests/test_services/test_task_manager.py
```

---

## Production Checklist

### Pre-Deployment

- [ ] Set all required environment variables
- [ ] Generate strong shared secret (32+ chars)
- [ ] Configure callback URL
- [ ] Set up database connection
- [ ] Configure LLM API keys
- [ ] Run full test suite
- [ ] Review logs for warnings

### Deployment

- [ ] Deploy to production environment
- [ ] Verify health endpoints
- [ ] Test callback connectivity
- [ ] Run smoke tests
- [ ] Monitor initial requests

### Post-Deployment

- [ ] Monitor error rates
- [ ] Check callback success rate
- [ ] Verify processing times
- [ ] Review logs for issues
- [ ] Set up alerts

---

## Monitoring

### Key Metrics

1. **Callback Success Rate**: `(successful / total) × 100`
2. **Processing Time**: Average time per task
3. **Error Rate**: `(failed / total) × 100`
4. **Queue Depth**: Number of pending tasks

### Logging

All operations are logged with structured data:

```python
logger.info("Task completed", extra={
    "processing_uuid": uuid,
    "task_type": "screen",
    "processing_time_ms": 8500,
    "status": "completed"
})
```

---

## Troubleshooting

### Callbacks Not Received

**Check:**
- Network connectivity to callback URL
- Shared secret matches in both services
- Firewall allows connections
- Callback endpoint is running

**Debug:**
```bash
curl -X POST $CALLBACK_URL \
  -H "Authorization: Bearer $CALLBACK_SHARED_SECRET" \
  -d '{"test": true}'
```

### Tests Failing

**Common Issues:**
- Missing environment variables
- Import path issues
- Async event loop errors

**Solutions:**
```bash
# Set PYTHONPATH
export PYTHONPATH="${PYTHONPATH}:$(pwd)"

# Use asyncio mode
pytest --asyncio-mode=auto
```

### High Processing Times

**Check:**
- LLM API latency
- Database connection pool
- Concurrent task limit

---

## Support

For issues or questions:
- Check application logs
- Review test results
- Verify configuration
- Contact development team

---

## License

MIT

---

*Last Updated: April 2026*  
*Version: 2.0*  
*Status: Production Ready*
