```markdown
# CrimeGuard — AI-Powered Crime Risk & Safe-Route Analytics Platform

![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express-339933?logo=nodedotjs&logoColor=white)
![React](https://img.shields.io/badge/React-Vite-61DAFB?logo=react&logoColor=black)
![Python](https://img.shields.io/badge/Python-AI%20Microservice-3776AB?logo=python&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-7.0-47A248?logo=mongodb&logoColor=white)

**CrimeGuard** is a containerized, full-stack microservices platform that predicts urban crime risk, renders geospatial crime heatmaps, and computes safer navigation routes. Built with a multi-container **Docker Compose** architecture, it pairs a **Python ML inference engine** with a hardened **Node.js/Express API gateway** and a **React + Nginx** web client.

---

## System Architecture

```text
+-------------------------------------------------------------------+
|                         Client Browser                            |
|                    http://localhost:3000                          |
+---------------------------------+---------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|  frontend (crimeguard-frontend)                                   |
|  React (Vite) + Nginx Reverse Proxy  |  Port 3000 -> 80           |
+---------------------------------+---------------------------------+
                                  |  REST API (/api/*)
                                  v
+-------------------------------------------------------------------+
|  backend (crimeguard-backend)                                     |
|  Node.js + Express API Gateway       |  Port 5000                 |
|  - JWT & Google OAuth 2.0 Verification                            |
|  - Nodemailer SMTP Password Recovery (SHA-256 Reset Tokens)       |
|  - Helmet, CORS, Rate Limiting & NoSQL Sanitization               |
+-----------------+---------------------------------+---------------+
                  |                                 |
                  | Internal Bridge Network         | Mongoose ODM
                  | (http://ai-service:8000)        | (mongodb://mongo:27017)
                  v                                 v
+-----------------------------------+   +---------------------------+
|  ai-service (crimeguard-ai)       |   |  mongo (crimeguard-mongo) |
|  Python ML Inference Service      |   |  MongoDB 7                |
|  - Crime Risk Scoring             |   |  - Users & Auth Tokens    |
|  - Heatmap Geospatial Aggregation |   |  - Persistent Volume      |
|  - Safe-Route Evaluation          |   |    (mongo_data:/data/db)  |
+-----------------------------------+   +---------------------------+
```

---

## Key Features

- **Geospatial Crime Heatmaps:** Interactive map visualization highlighting historical and predicted high-risk zones.
- **Predictive Crime Risk Scoring:** Evaluates location, time, and environmental parameters via the Python AI microservice.
- **Safe-Route Recommendation:** Compares candidate paths against spatial risk weights to suggest safer travel corridors.
- **Enterprise-Grade Authentication:**
  - Standard email/password registration and login with client- and server-side password strength rules.
  - **Google OAuth 2.0 Sign-In** verified server-side via `google-auth-library`.
  - **Self-Service Password Recovery** delivering time-limited, SHA-256 hashed reset tokens over Gmail SMTP (`Nodemailer`).
- **Defense-in-Depth API Security:** Configured with `helmet` HTTP security headers, route-level rate limiting (`express-rate-limit`), NoSQL injection sanitization (`express-mongo-sanitize`), request size limits, and strict CORS origins.
- **Production Container Orchestration:** Multi-stage Docker builds (`node:alpine` + `nginx:alpine`), isolated bridge networking (`crimeguard-net`), persistent database storage, and `service_healthy` startup ordering.

---

## Project Structure

```text
Crime-Risk-analyser/
├── ai-service/                 # Python ML microservice (port 8000)
│   ├── Dockerfile
│   └── ...
├── backend/                    # Node.js / Express API gateway (port 5000)
│   ├── models/
│   │   └── User.js             # User schema (local credentials, Google ID, hashed reset tokens)
│   ├── routes/
│   │   ├── auth.js             # Register, Login, Google OAuth, Forgot & Reset Password
│   │   ├── heatmap.js          # Proxies heatmap requests to AI_SERVICE_URL
│   │   └── predict.js          # Proxies risk prediction & routing to AI_SERVICE_URL
│   ├── Dockerfile
│   ├── package.json
│   └── server.js               # Express app, Helmet, CORS, rate limiter, health check
├── frontend/                   # React (Vite) + Nginx SPA (port 3000)
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Login.jsx
│   │   │   ├── Register.jsx
│   │   │   ├── ForgotPassword.jsx
│   │   │   └── ResetPassword.jsx
│   │   └── App.jsx             # Routing & GoogleOAuthProvider wrapper
│   ├── Dockerfile              # Multi-stage build with Vite build-arg injection
│   ├── nginx.conf
│   └── package.json
├── .env.example                # Environment variable template
├── .gitignore                  # Excludes .env secrets, node_modules, and build artifacts
├── docker-compose.yml          # Full 4-service orchestration with health checks
└── README.md
```

---

## Environment Variables

Create a `.env` file in the project root (based on `.env.example`) before building:

| Variable | Required | Description | Example |
| :--- | :---: | :--- | :--- |
| `MONGO_URI` | Yes | MongoDB connection string | `mongodb://mongo:27017/crimeguard` |
| `PORT` | Yes | Express backend listening port | `5000` |
| `JWT_SECRET` | Yes | Strong random secret for signing JWTs | `64_char_random_hex_string` |
| `FRONTEND_URL` | Yes | Allowed CORS origin & password reset link base URL | `http://localhost:3000` |
| `GOOGLE_CLIENT_ID` | Yes | Google Cloud Web OAuth 2.0 Client ID (Backend) | `xxxx.apps.googleusercontent.com` |
| `VITE_GOOGLE_CLIENT_ID` | Yes | Google Cloud Web OAuth 2.0 Client ID (Frontend build) | `xxxx.apps.googleusercontent.com` |
| `SMTP_USER` | Optional | Gmail address used to dispatch password reset emails | `your.email@gmail.com` |
| `SMTP_PASS` | Optional | 16-character Google App Password for `SMTP_USER` | `abcdefghijklmnop` |

---

## Quick Start

### 1. Clone & Configure Environment

```bash
git clone [https://github.com/Sumaanalikhan/Crime-Risk-analyser.git](https://github.com/Sumaanalikhan/Crime-Risk-analyser.git)
cd Crime-Risk-analyser
cp .env.example .env
# Edit .env and add your JWT_SECRET, Google OAuth Client ID, and Gmail App Password
```

### 2. Build & Launch with Docker Compose

```bash
docker compose up -d --build
```

### 3. Verify Service Health

```bash
docker compose ps
```

All four containers (`crimeguard-mongo`, `crimeguard-ai`, `crimeguard-backend`, `crimeguard-frontend`) should report `Up` / `Healthy`.

- **Web Application:** `http://localhost:3000`
- **Backend Health Endpoint:** `http://localhost:5000/api/health`
- **AI Service Endpoint:** `http://localhost:8000/heatmap-data`

---

## API Overview

| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/health` | Public | Container health check for backend & database readiness |
| `POST` | `/api/auth/register` | Public | Create a new user account with strong password validation |
| `POST` | `/api/auth/login` | Public | Authenticate with email/password and issue a JWT |
| `POST` | `/api/auth/google` | Public | Verify Google ID token and issue a session JWT |
| `POST` | `/api/auth/forgot-password` | Public | Generate SHA-256 reset token and send SMTP recovery email |
| `POST` | `/api/auth/reset-password/:token` | Public | Validate reset token expiry and update user password |
| `GET` | `/api/heatmap` | Protected | Fetch geospatial crime density data from the AI microservice |
| `POST` | `/api/predict` | Protected | Calculate crime risk score and safe-route metrics |

---

## Local Development (Without Docker Rebuilds)

For rapid hot-reload editing (`nodemon` + `vite`) while keeping Docker stopped:

```bash
# Terminal 1 — Backend
cd backend && npm install && npm run dev

# Terminal 2 — Frontend
cd frontend && npm install && npm run dev
```

---

## License

Developed by [Suman Ali Khan](https://github.com/Sumaanalikhan) for academic and portfolio demonstration purposes.

```