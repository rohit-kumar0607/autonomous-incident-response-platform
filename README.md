# Autonomous Incident Response Platform

An AI-assisted SRE platform for detecting service failures, collecting operational evidence, producing a structured root-cause analysis, and offering a tightly controlled remediation path. The project is a Docker Compose-based monorepo: Kubernetes, Helm, and arbitrary remote command execution are deliberately out of scope.

## What it does

The platform monitors four demo microservices—`payment-service`, `order-service`, `inventory-service`, and `user-service`—and provides a React command center for incidents and service telemetry.

When an alert arrives, the Incident Engine validates it, suppresses duplicates, persists an incident, gathers evidence from Prometheus and Loki, and asks Gemini for an RCA. Gemini may recommend the single supported remediation identifier, `restart_service`, but a human must explicitly approve it before any action is performed.

## Architecture

```text
Demo microservices
  ├─ metrics ───────────────────────> Prometheus
  ├─ container logs ────────────────> Promtail ──> Loki
  └─ traces ────────────────────────> Jaeger

Alert producer / monitoring source ──> Redpanda topic: platform.alerts
                                         │
                                         ▼
                                  Incident Engine
                         validate → Redis deduplicate → PostgreSQL
                                         │
                                         ▼
                         Prometheus + Loki evidence collection
                                         │
                                         ▼
                                  Gemini structured RCA
                                         │
                                         ▼
                          FastAPI + React command center
                                         │
                              human approval only
                                         ▼
                    allowlisted Docker Compose service restart
```

## Repository layout

| Path | Purpose |
| --- | --- |
| `microservices/` | Demo User, Inventory, Payment, and Order FastAPI services. |
| `sre_platform/incident_engine/` | Redpanda alert consumer, validation, deduplication, incident lifecycle, and evidence collection. |
| `sre_platform/ai_rca/` | Gemini client, RCA response schema, prompt construction, and RCA persistence. |
| `sre_platform/api/` | FastAPI incident and observability endpoints. |
| `sre_platform/remediation/` | Explicit allowlist and background workflow for controlled remediation. |
| `sre_platform/database/` | SQLAlchemy incident model and session utilities. |
| `migrations/` | Alembic schema migrations. |
| `infrastructure/` | Docker Compose plus Prometheus, Loki, and Promtail configuration. |
| `frontend/` | React, TypeScript, and Vite command-center dashboard. |
| `tests/` | Backend validation, remediation API/workflow, and remediation safety tests. |
| `shared/` | Shared telemetry support used by the demo services. |

## Incident lifecycle

1. A JSON alert is published to `platform.alerts` in Redpanda.
2. The Incident Engine rejects malformed alerts before Redis or PostgreSQL access. Required fields are `service_name`, `alert_name`, `severity`, `message`, and an ISO-8601 `timestamp`.
3. Only the four monitored services and severities `SEV-1` through `SEV-4` are accepted. Extra fields and unsafe type coercion are rejected.
4. Redis obtains a per-service lock to suppress duplicate alerts for ten minutes.
5. A PostgreSQL incident is created and moves through `DETECTED`, `INVESTIGATING`, and `DIAGNOSED`.
6. The evidence collector queries Prometheus metrics and Loki error logs, then stores the resulting evidence on the incident.
7. Gemini returns validated RCA data: probable root cause, confidence, reasoning, recommended action, and an optional constrained remediation identifier.
8. A successful RCA moves the incident to `RCA_COMPLETE`. Resolution is separate and remains a human action.

## Controlled remediation

Remediation is intentionally narrow and human-gated:

- The only supported action is `restart_service`.
- The only eligible logical services are `payment-service`, `order-service`, `inventory-service`, and `user-service`.
- The action maps to a fixed Docker Compose service name and runs with a fixed subprocess argument list; neither LLM output nor user input becomes a shell command.
- The API immediately records `REMEDIATION_RUNNING` and queues a background workflow, so approval does not wait for the Docker operation.
- The workflow always records `REMEDIATION_SUCCESS` or `REMEDIATION_FAILED`, including failure output/error and execution time.

Remediation status is independent of incident resolution:

```text
WAITING_FOR_APPROVAL
        ↓ human approval
REMEDIATION_RUNNING
        ↓
REMEDIATION_SUCCESS or REMEDIATION_FAILED
```

## Services and local ports

| Service | Purpose | Host port |
| --- | --- | --- |
| Platform API | Incident and observability API | `8080` |
| Frontend (Vite development server) | Command center | `5173` |
| User service | Demo target service | `8001` |
| Inventory service | Demo target service | `8002` |
| Payment service | Demo target service | `8003` |
| Order service | Demo target service | `8004` |
| PostgreSQL | Incident persistence | `5432` |
| Redis | Alert deduplication | `6379` |
| Redpanda | Alert messaging | `9092` / `29092` |
| Prometheus | Metrics | `9090` |
| Loki | Logs | `3100` |
| Grafana | Dashboards | `3000` |
| Jaeger | Trace UI | `16686` |

## Getting started

### Prerequisites

- Docker Desktop with Docker Compose
- A Gemini API key
- Node.js and npm for the frontend development server

### Configure environment variables

Copy the Compose template and set a real Gemini key:

```bash
cp infrastructure/.env.example infrastructure/.env
```

`infrastructure/.env` is ignored by Git and must never be committed. The checked-in `.env.example` files contain placeholders only.

### Start the platform

```bash
docker compose -f infrastructure/docker-compose.yml up --build
```

Compose waits for PostgreSQL, Redis, and Redpanda health checks before starting dependent platform services. Both the API and Incident Engine run `alembic upgrade head` before their application process starts.

### Start the frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` for the command center and `http://localhost:8080/docs` for interactive API documentation.

### Send a sample alert

With the Compose stack running:

```bash
docker compose -f infrastructure/docker-compose.yml exec platform_engine python -m sre_platform.simulate_alert
```

The simulator emits a valid `SEV-1` alert for `payment-service`.

## API overview

### Incident API

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/health` | Platform API health probe. |
| `GET` | `/incidents` | List incidents, newest first. |
| `GET` | `/incidents/{id}` | Get incident evidence, RCA, and remediation state. |
| `POST` | `/incidents/{id}/resolve` | Mark an incident resolved. |
| `POST` | `/incidents/{id}/approve-remediation` | Approve an eligible remediation and queue background execution. |

### Service observability API

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/services/health` | Current Prometheus-backed health and golden-signal values. |
| `GET` | `/services/{service}/metrics?range=15m|1h|6h|24h` | Prometheus time-series metrics for a service. |
| `GET` | `/services/{service}/logs` | Recent Loki logs for a service. |

Observability endpoints return `503` when Prometheus or Loki is temporarily unavailable instead of fabricating telemetry.

## Database migrations

Alembic is the source of truth for schema evolution. Application startup verifies the expected schema but does not call `create_all`.

Run migrations locally with the appropriate `DATABASE_URL`:

```bash
alembic upgrade head
```

The current migrations establish the `incidents` table and the persistent remediation execution fields.

## Testing and verification

Backend tests cover strict alert validation, remediation API guards, asynchronous workflow persistence, and allowlist/subprocess safety.

```bash
python -m unittest discover -s tests -v
```

Run the frontend production build with:

```bash
cd frontend
npm run build
```

Validate the Compose configuration with:

```bash
docker compose -f infrastructure/docker-compose.yml config --quiet
```

## Security and operational boundaries

- Secrets are supplied through ignored environment files; do not commit API keys or `.env` files.
- Alerts are strictly validated before cache, database, or downstream processing.
- Database changes are made through Alembic migrations.
- Service readiness is checked before platform dependencies start.
- Remediation does not accept arbitrary commands, actions, or service names.
- Kubernetes and Helm are intentionally not part of this project.

## Current scope and limitations

This is a demonstration platform intended to illustrate an incident-response workflow. Before a production deployment, add durable job execution, authentication and authorization, audit trails, centralized secret management, stronger alert source authentication, rate limiting, and deployment-specific operational controls.
