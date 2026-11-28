# Trivector 360 Installation Guide

## Prerequisites
- **Node.js**: v20.x or higher
- **npm**: v10.x or higher
- **PostgreSQL**: v16.x or Docker Desktop
- **Git**

---

## Local Setup (Windows / Linux)

### 1. Clone Repository
```bash
git clone https://github.com/Anilbirada/TRIVECTOR-360.git
cd TRIVECTOR-360
```

### 2. Configure Environment Variables
Copy `.env.example` to `server/.env`:
```bash
cp .env.example server/.env
```
Update parameters inside `server/.env`:
```ini
PORT=5000
DATABASE_URL=postgresql://trivector:trivector_dev_password@localhost:5432/trivector360
JWT_SECRET=replace-with-a-secure-development-secret
CLIENT_URL=http://localhost:5173
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini
CHROMA_URL=http://localhost:8000
```

### 3. Install Dependencies
```bash
# Root dependencies
npm install

# Backend and frontend dependencies
npm run install:all
```

### 4. Database Initialization
Start PostgreSQL via Docker or local service:
```bash
# Via Docker:
docker compose up -d db chroma

# Initialize schema and enterprise seed data:
npm run seed --prefix server
node server/src/seedEnterprise.js
```

### 5. Start Development Servers
```bash
npm run dev
```

- Frontend interface: `http://localhost:5173`
- Backend REST API: `http://localhost:5000/api/health`

### 6. Verify Installation
Run the automated test suite:
```bash
node server/tests/enterprise.test.js
```
All 20 test scenarios should report `[PASS]`.
