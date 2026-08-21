# Autonomous Incident Response Platform

An AI-powered SRE/DevOps platform designed to automatically detect, investigate, diagnose, and respond to failures in distributed applications.

## Project Structure

This project uses a monorepo approach with the following logical domains:

- `/microservices/`: The target containerized microservices (User, Order, Payment, Inventory).
- `/sre_platform/`: The core Event Pipeline, Incident Engine, AI RCA, and Remediation Engine.
- `/infrastructure/`: Docker Compose configurations, Kubernetes manifests, and observability setup (Prometheus, Loki, OpenTelemetry).
- `/frontend/`: React + TypeScript Control Center dashboard.
- `/shared/`: Shared libraries, schemas, and configurations.

## Architecture Flow
```
Microservices 
    ↓
Observability Layer (Prometheus + Loki + OpenTelemetry)
    ↓
Event Detection & Kafka Pipeline
    ↓
Incident Engine & Evidence Collection
    ↓
AI Root Cause Analysis Engine
    ↓
Human Approval OR Safe Auto-Remediation
    ↓
Docker/Kubernetes Execution
    ↓
Recovery Verification
```
