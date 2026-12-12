# PingPong — Website Uptime & Latency Monitor

**Every Ping. Every Pong. Every Website.**

PingPong is a full-stack MERN (MongoDB, Express.js, React, Node.js) website monitoring application that tracks website availability, measures HTTP response latency in milliseconds, logs historical checks, and automatically pings registered endpoints every 5 minutes.

---

## Core Features

- **User Authentication & Isolation:** Secure JWT-based registration and login with `bcryptjs` password hashing. Each user manages their own private list of monitored websites.
- **Automated 5-Minute Monitoring Engine:** Powered by `node-cron` with overlap protection (`isJobRunning` lock) and batched concurrent HTTP checks.
- **Smart Status Classification:**
  - `UP` — HTTP status `200–399` and response time `<= 2000ms`
  - `SLOW` — HTTP status `200–399` and response time `> 2000ms`
  - `DOWN` — HTTP status `>= 400`, DNS resolution failure, network error, or timeout (`> 8000ms`)
- **Real Uptime & Performance Grading:** Calculates true uptime percentage strictly from recorded checks (`successfulChecks / totalChecks * 100`) and assigns latency grades (`A+` through `F`).
- **SSRF Security Protection:** Validates URL syntax and protocols (`http`/`https` only), blocks `localhost`, private IPv4/IPv6 ranges, cloud metadata endpoints (`169.254.169.254`), and re-validates every HTTP redirect target.
- **Interactive Command Center UI:** Live 12-bar heartbeat sparklines on every monitor card, response-time history modal, one-click **Ping All Sites**, **Copy Status Report** clipboard export, and status/search filtering.

---

## Tech Stack

- **Frontend:** React 19, Vite, Tailwind CSS v4, Axios, React Router
- **Backend:** Node.js, Express.js, Mongoose, `node-cron`, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`
- **Database:** MongoDB Atlas

---

## Project Structure

```text
Pingpong/
├── backend/
│   ├── src/
│   │   ├── config/db.js                  # MongoDB Atlas connection
│   │   ├── controllers/                  # Auth & website route handlers
│   │   ├── middleware/                   # JWT protection & global error handler
│   │   ├── models/                       # User, Website, and MonitoringCheck schemas
│   │   ├── routes/                       # /api/auth and /api/websites routes
│   │   ├── services/
│   │   │   ├── monitorService.js         # HTTP ping engine & uptime calculator
│   │   │   ├── schedulerService.js       # 5-minute cron scheduler
│   │   │   └── urlSecurityService.js     # SSRF & private IP validator
│   │   ├── validators/inputValidator.js  # Request input validation
│   │   └── server.js                     # Express entry point
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/                   # StatusBadge & HistoryModal
│   │   ├── context/AuthContext.jsx       # Session & JWT state management
│   │   ├── pages/                        # LoginPage, RegisterPage, DashboardPage
│   │   ├── services/api.js               # Axios instance with Bearer interceptor
│   │   ├── App.jsx
│   │   └── index.css
│   ├── .env.example
│   └── package.json
├── .gitignore
└── README.md
```

---

## Local Setup Instructions

### 1. Clone the Repository
```bash
git clone [https://github.com/Sriragulcodez/Pingpong.git](https://github.com/Sriragulcodez/Pingpong.git)
cd Pingpong
```

### 2. Configure and Start the Backend
```bash
cd backend
npm install
```
Create a `backend/.env` file using `backend/.env.example` as a reference:
```env
PORT=5000
MONGO_URI=your_mongodb_atlas_connection_string
JWT_SECRET=your_secret_jwt_key
FRONTEND_URL=http://localhost:5173
```
Start the backend server:
```bash
npm run dev
```

### 3. Configure and Start the Frontend
Open a second terminal:
```bash
cd frontend
npm install
```
Create a `frontend/.env` file using `frontend/.env.example`:
```env
VITE_API_URL=http://localhost:5000/api
```
Start the Vite development server:
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## API Reference

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Verify backend API status |
| `POST` | `/api/auth/register` | Public | Register a new user account |
| `POST` | `/api/auth/login` | Public | Authenticate user and receive JWT |
| `GET` | `/api/auth/me` | Private | Get currently logged-in user profile |
| `GET` | `/api/websites` | Private | List user websites, recent checks, and KPI summary |
| `POST` | `/api/websites` | Private | Validate URL, save website, and run initial check |
| `POST` | `/api/websites/:id/check` | Private | Trigger an immediate manual check |
| `GET` | `/api/websites/:id/history` | Private | Fetch up to 30 recent check logs for a website |
| `DELETE` | `/api/websites/:id` | Private | Delete a website and its monitoring history |
