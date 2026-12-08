# LifeLift

Full-stack training, nutrition, and daily schedule planner built for college students managing gym sessions, coursework, hostel meals, and sleep recovery on a tight budget.

## Core Modules

- **Meal Finder (`/food-advisor`)** — Filters local hostel/canteen/delivery food options by remaining daily budget, mess availability, and protein deficit, then selects an optimal meal with macro breakdown and rationale.
- **Food Diary (`/food-diary`)** — Logs daily meals and estimates calories and protein against profile targets using natural-language quantity inputs.
- **Label Scanner (`/ingredient-scanner`)** — Extracts ingredient text from packaged food labels in-browser via camera capture or image upload (`tesseract.js` OCR), evaluates additives and price value, and persists scan history.
- **Workout Split (`/workout-planner`)** — Generates 3-, 4-, or 5-day training splits with weekly coaching notes, expandable exercise tables, and optimistic day-completion tracking.
- **Daily Schedule (`/schedule`)** — Auto-schedules college hours, workouts, study blocks, meals, personal time, and overnight sleep targets, with a manual block builder and cloud persistence per calendar date.
- **Progress & Streaks (`/progress`)** — Tracks consecutive gym weeks (>=80% weekly target), sleep streaks, protein target streaks, and 4-week consistency metrics.
- **Coach Chat (`/chat`)** — Context-aware chat assistant seeded with the user's body stats, fitness goal, daily budget, and protein target.

## Tech Stack

- **Frontend:** React 18, React Router v6, Axios, Tesseract.js, custom CSS design tokens
- **Backend:** Node.js, Express.js, Mongoose ODM
- **Database:** MongoDB
- **Auth:** JWT (`jsonwebtoken`) + `bcryptjs` password hashing (12 salt rounds)
- **LLM Inference:** Groq Chat Completions API (`llama-3.3-70b-versatile`) with retry/rate-limit handling

## Project Structure

```text
peakmode/
├── client/
│   ├── public/index.html
│   └── src/
│       ├── components/        # Sidebar, SleepTracker, StreakBadges, CamScanner, Icons, PrivateRoute
│       ├── context/           # AuthContext (useReducer + token verification)
│       ├── pages/             # Dashboard, Login, Register, ProfileSetup, FoodAdvisor, FoodDiary,
│       │                      # IngredientScanner, WorkoutPlanner, Schedule, Progress, Chat
│       ├── styles/            # globals.css, Auth.css, Spinner.css
│       └── utils/             # Axios instance with Bearer auth + 401 interceptor
└── server/
    ├── data/                  # Static Indian hostel food catalog & 3/4/5-day workout split templates
    ├── middleware/            # JWT verification middleware (protect)
    ├── models/                # User, FoodEntry, ScanHistory, SleepLog, WorkoutLog, DailySchedule
    ├── routes/                # REST API endpoints grouped by domain
    ├── services/              # aiService.js (Groq REST client with retry + 429 handling)
    └── server.js              # Express entrypoint & MongoDB connection
```

## Local Setup

### Prerequisites

- Node.js >= 18
- MongoDB (local instance or MongoDB Atlas)
- A [Groq API key](https://console.groq.com/)

### 1. Install dependencies

```bash
cd server
npm install

cd ../client
npm install
```

### 2. Configure environment

Copy the environment template and fill in your credentials:

```bash
cd server
cp .env.example .env
```

Required variables in `server/.env`:

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/lifelift
JWT_SECRET=your_random_secret_string
JWT_EXPIRES_IN=7d
GROQ_API_KEY=gsk_...
CLIENT_ORIGIN=http://localhost:3000
```

### 3. Run development servers

Backend (port 5000):

```bash
cd server
npm run dev
```

Frontend (port 3000, proxied to `:5000` via `client/package.json`):

```bash
cd client
npm start
```

## API Overview

| Domain | Endpoints | Auth |
|---|---|---|
| Health | `GET /api/health` | Public |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` | Public / Bearer |
| User Profile | `GET /api/user/profile`, `PUT /api/user/profile` | Bearer |
| Meal Finder | `POST /api/food/recommend` | Bearer |
| Food Diary | `POST /api/food-diary/log`, `GET /api/food-diary/today`, `GET /api/food-diary/:date`, `DELETE /api/food-diary/:id` | Bearer |
| Label Scanner | `POST /api/ingredients/analyze`, `GET /api/ingredients/history`, `DELETE /api/ingredients/history` | Bearer |
| Workout Split | `GET /api/workout/current-week`, `POST /api/workout/generate`, `POST /api/workout/log-day`, `GET /api/workout/history` | Bearer |
| Schedule | `POST /api/schedule/generate`, `POST /api/schedule/save`, `GET /api/schedule/day/:date` | Bearer |
| Sleep Log | `POST /api/sleep/log`, `GET /api/sleep/week`, `GET /api/sleep/average` | Bearer |
| Streaks & Stats | `GET /api/streaks/overview`, `GET /api/streaks/stats` | Bearer |
| Coach Chat | `POST /api/chat` | Bearer |

## License

MIT
