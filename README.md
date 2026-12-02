```markdown
# CrimeGuard Karachi — Containerized 3-Tier Spatial Crime Risk & Safe-Routing Platform

![CI/CD Pipeline](https://github.com/Sumaanalikhan/Crime-Risk-analyser/actions/workflows/ci-cd.yml/badge.svg)
![Docker](https://img.shields.io/badge/Docker-Multi--Stage_Compose-2496ED?logo=docker&logoColor=white)
![FastAPI](https://img.shields.io/badge/AI_Service-FastAPI_%2B_Scikit--Learn-009688?logo=fastapi&logoColor=white)
![Node.js](https://img.shields.io/badge/Backend-Node.js_%2B_Express-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/Frontend-React_%2B_Vite_%2B_Nginx-61DAFB?logo=react&logoColor=black)

A production-ready, full-stack geospatial crime intelligence platform built for **Karachi, Pakistan**. CrimeGuard combines a **Random Forest spatial-temporal risk engine**, an **API gateway with resilient fallback handling**, and an **interactive Leaflet/Turf.js mapping frontend**—fully containerized with multi-stage Docker builds, health-gated Docker Compose orchestration, and automated GitHub Actions CI/CD.

---

## System Architecture

```text
[ Browser (React + Vite + Leaflet) ]
               │
               ▼  Port 3000 (HTTP)
┌─────────────────────────────────────────┐
│  Frontend Container (nginx:alpine)      │
│  • Multi-stage Node 20 -> Nginx build   │
│  • Gzip compression & SPA route fallback│
└──────────────┬──────────────────────────┘
               │  REST API (Port 5000)
               ▼
┌─────────────────────────────────────────┐
│  Backend Gateway (node:20-alpine)       │
│  • Express REST API & JWT Auth          │
│  • Request timeouts & /api/health probe │
└───┬─────────────────────────────────┬───┘
    │ Bridge Network (crimeguard-net) │
    ▼                                 ▼
┌───────────────────────────┐   ┌───────────────────────────────┐
│  AI Microservice          │   │  Database Container           │
│  (python:3.11-slim)       │   │  (mongo:7)                    │
│  • FastAPI + Uvicorn      │   │  • Persistent named volume    │
│  • Random Forest Regressor│   │  • mongosh ping healthcheck   │
└───────────────────────────┘   └───────────────────────────────┘

```

---

## Key Engineering & DevOps Highlights

* **Microservices Decoupling:** Separates ML inference (`FastAPI`), API orchestration & authentication (`Express`), persistence (`MongoDB`), and static UI delivery (`Nginx`) into isolated containers communicating over an internal Docker bridge network (`crimeguard-net`).
* **Multi-Stage Image Optimization:** Compiles the React/Vite bundle in `node:20-alpine` and copies only static assets into `nginx:alpine`, reducing the production frontend image footprint by ~8x while eliminating build-time attack surface.
* **Health-Gated Orchestration:** `docker-compose.yml` enforces startup ordering via active `healthcheck` probes (`mongosh` ping, FastAPI `/heatmap-data`, and Express `/api/health`) so the API gateway boots only after downstream dependencies are ready.
* **Automated CI/CD Pipeline:** GitHub Actions (`.github/workflows/ci-cd.yml`) runs parallel validation across all three tiers (Vite production build & route audit, Node syntax checks, Python bytecode compilation) followed by a `docker compose build` verification stage on every push and pull request.
* **Geospatial Risk & Safe-Route Engine:** Evaluates neighborhood and time-of-day crime risk across Karachi using a Scikit-Learn Random Forest model, rendering interactive risk heatmaps and Turf.js-scored commuter routes with persistent `sessionStorage` handoffs.

---

## Tech Stack

| Layer | Technologies | Container Base |
| --- | --- | --- |
| **Frontend** | React 18, Vite, Leaflet, Turf.js, Tailwind CSS | `node:20-alpine` → `nginx:alpine` |
| **Backend Gateway** | Node.js 20, Express.js, Mongoose, JWT | `node:20-alpine` |
| **AI / ML Service** | Python 3.11, FastAPI, Uvicorn, Scikit-Learn, Pandas | `python:3.11-slim` |
| **Database** | MongoDB 7 (Persistent Volume `mongo_data`) | `mongo:7` |
| **DevOps & CI/CD** | Docker, Docker Compose, GitHub Actions, Nginx | Ubuntu Linux Runners |

---

## Quick Start (Docker Compose)

### Prerequisites

* [Docker](https://docs.docker.com/get-docker/) & Docker Compose v2+

### 1. Clone the Repository

```bash
git clone [https://github.com/Sumaanalikhan/Crime-Risk-analyser.git](https://github.com/Sumaanalikhan/Crime-Risk-analyser.git)
cd Crime-Risk-analyser

```

### 2. Build and Launch the 4-Container Stack

```bash
docker compose up --build -d

```

### 3. Verify Container Health

```bash
docker compose ps

```

All backend services (`crimeguard-mongo`, `crimeguard-ai`, `crimeguard-backend`) report `Up (healthy)`, and `crimeguard-frontend` serves the UI on port `3000`.

### 4. Access the Services

* **Web Application:** `http://localhost:3000`
* **Backend Health Check:** `http://localhost:5000/api/health`
* **AI Service Swagger Docs:** `http://localhost:8000/docs`

### 5. Stop and Clean Up

```bash
docker compose down

```

---

## API Reference

| Method | Endpoint | Service | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Backend | Diagnostics probe verifying MongoDB and AI service connectivity |
| `POST` | `/api/predict` | Backend → AI | Predicts spatial-temporal crime risk score for a Karachi location and time |
| `GET` | `/api/heatmap` | Backend → AI | Fetches aggregated geospatial risk coordinates for Leaflet heatmap rendering |
| `POST` | `/api/auth/register` | Backend | Registers a new user account with hashed credentials |
| `POST` | `/api/auth/login` | Backend | Authenticates user and issues a signed JWT |
| `POST` | `/predict` | AI Service | Direct FastAPI Random Forest inference endpoint |
| `GET` | `/heatmap-data` | AI Service | Direct FastAPI spatial risk matrix endpoint |

---

## Project Structure

```text
Crime-Risk-analyser/
├── .github/
│   └── workflows/
│       └── ci-cd.yml          # Multi-tier CI & Docker Compose build verification
├── ai-service/
│   ├── main.py                # FastAPI + Random Forest spatial risk engine
│   ├── requirements.txt       # Pinned Python ML dependencies
│   ├── Dockerfile             # Slim Python 3.11 container image
│   └── .dockerignore
├── backend/
│   ├── routes/                # Express routes (predict, heatmap, auth)
│   ├── server.js              # API gateway & /api/health diagnostics
│   ├── package.json
│   ├── Dockerfile             # Production Node 20 Alpine container
│   └── .dockerignore
├── frontend/
│   ├── src/                   # React pages (Home, Heatmap, PredictRisk, SafeRoutes, Dashboard)
│   ├── nginx.conf             # Gzip & SPA try_files fallback routing
│   ├── Dockerfile             # Multi-stage Node builder -> Nginx runtime
│   └── .dockerignore
└── docker-compose.yml         # Health-gated 4-service orchestration

```

---

## Author

**Suman Ali Khan** — Software Engineering Undergraduate | DevOps & Cloud Engineering

[GitHub](https://github.com/Sumaanalikhan)

```

```