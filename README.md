# 🚀 TaskFlow — Team Task Manager

A full-stack team task management app with role-based access control, built with **Node.js + Express + SQLite** (backend) and **React + Vite** (frontend).

---

## 📁 Project Structure

```
team-task-manager/
├── backend/
│   ├── config/
│   │   └── database.js        # SQLite setup & schema
│   ├── middleware/
│   │   └── auth.js            # JWT auth + RBAC middleware
│   ├── routes/
│   │   ├── auth.js            # Register, login, profile
│   │   ├── projects.js        # CRUD + member management
│   │   ├── tasks.js           # Tasks + comments
│   │   └── dashboard.js       # Stats + global search
│   ├── data/                  # SQLite database (auto-created)
│   ├── server.js              # Express app entry point
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── auth/
│   │   │   ├── layout/        # Sidebar, topbar, search
│   │   │   ├── projects/      # ProjectModal, MembersModal
│   │   │   └── tasks/         # TaskCard, TaskModal
│   │   ├── context/
│   │   │   └── AuthContext.jsx
│   │   ├── hooks/
│   │   │   └── useDebounce.js
│   │   ├── pages/
│   │   │   ├── LoginPage.jsx
│   │   │   ├── RegisterPage.jsx
│   │   │   ├── DashboardPage.jsx
│   │   │   ├── ProjectsPage.jsx
│   │   │   ├── ProjectDetailPage.jsx  # Kanban board
│   │   │   ├── TaskDetailPage.jsx
│   │   │   ├── TeamPage.jsx
│   │   │   └── ProfilePage.jsx
│   │   ├── utils/
│   │   │   └── api.js         # Axios client + all API calls
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
├── seed.js                    # Demo data seed script
├── railway.json               # Railway deployment config
├── nixpacks.toml              # Build instructions for Railway
├── .gitignore
└── package.json               # Root scripts
```

---

## ⚙️ Local Setup (VS Code)

### Prerequisites
- Node.js 18+ ([download](https://nodejs.org))
- npm (comes with Node)
- Git ([download](https://git-scm.com))
- VS Code ([download](https://code.visualstudio.com))

### Step 1 — Open in VS Code
```bash
# Clone or extract the project folder, then:
code team-task-manager
```

### Step 2 — Install dependencies
Open the VS Code terminal (`Ctrl+` ` `) and run:
```bash
# Install root dependencies
npm install

# Install backend dependencies
cd backend && npm install && cd ..

# Install frontend dependencies
cd frontend && npm install && cd ..
```

### Step 3 — Set up environment variables
```bash
# Copy the example env file
cp backend/.env.example backend/.env
```
Open `backend/.env` and it looks like this (defaults work for local dev):
```
PORT=5000
NODE_ENV=development
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production-minimum-32-chars
DB_PATH=./data/taskmanager.db
CLIENT_URL=http://localhost:5173
```

### Step 4 — Run the seed script (creates demo users)
```bash
node seed.js
```
This creates:
- **Admin**: `demoadmin@taskflow.app` / `demo1234`
- **Member**: `demomember@taskflow.app` / `demo1234`
- Plus 2 extra member accounts

### Step 5 — Start both servers
```bash
# Option A: Start both together (requires concurrently)
npm run dev

# Option B: Start separately in two terminals
# Terminal 1:
cd backend && npm run dev
# Terminal 2:
cd frontend && npm run dev
```

### Step 6 — Open the app
- Frontend: http://localhost:5173
- Backend API: http://localhost:5000/api
- Health check: http://localhost:5000/api/health

---

## 🌐 Deploy to Railway

### Step 1 — Push to GitHub
```bash
git init
git add .
git commit -m "Initial commit"
# Create a new repo on GitHub, then:
git remote add origin https://github.com/YOUR_USERNAME/team-task-manager.git
git push -u origin main
```

### Step 2 — Create Railway project
1. Go to [railway.app](https://railway.app) → Sign up / Log in
2. Click **New Project** → **Deploy from GitHub repo**
3. Select your `team-task-manager` repository
4. Railway will auto-detect the `railway.json` config

### Step 3 — Set environment variables in Railway
In your Railway project → **Variables** tab, add:
```
NODE_ENV=production
JWT_SECRET=generate-a-strong-random-secret-here-minimum-32-chars
DB_PATH=./data/taskmanager.db
PORT=5000
```
For `CLIENT_URL`, set it after you get your Railway URL (e.g. `https://your-app.up.railway.app`).

### Step 4 — Add a volume for persistent database
1. In Railway → your service → **Volumes**
2. Add volume, mount path: `/app/backend/data`
3. This ensures your SQLite DB persists between deployments

### Step 5 — Deploy & get your URL
- Click **Deploy** — Railway builds and deploys
- Go to **Settings** → **Domains** → generate a public URL
- Update `CLIENT_URL` env var with this URL
- Visit `https://your-app.up.railway.app` — it's live! 🎉

### Step 6 — Seed the production database
After deploy, run the seed via Railway's shell or via the API directly by registering with `/api/auth/register`.

---

## 🔐 Role-Based Access Control

| Feature | Admin | Project Owner/Admin | Project Member |
|---------|-------|---------------------|----------------|
| View all projects | ✅ | ✅ (own) | ✅ (assigned) |
| Create projects | ✅ | ✅ | ✅ |
| Edit any project | ✅ | ✅ | ❌ |
| Delete any project | ✅ | ✅ | ❌ |
| Add project members | ✅ | ✅ | ❌ |
| Remove members | ✅ | ✅ | ❌ |
| Create tasks | ✅ | ✅ | ✅ |
| Edit any task | ✅ | ✅ | Own only |
| Delete tasks | ✅ | ✅ | Own only |
| Manage user roles | ✅ | ❌ | ❌ |
| View all users | ✅ | ✅ (basic) | ✅ (basic) |

---

## 🛠 API Endpoints

### Auth
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Get current user |
| PUT | `/api/auth/profile` | Update profile/password |
| GET | `/api/auth/users` | List users |
| PUT | `/api/auth/users/:id/role` | Update role (admin) |

### Projects
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/projects` | List accessible projects |
| POST | `/api/projects` | Create project |
| GET | `/api/projects/:id` | Get project with members & stats |
| PUT | `/api/projects/:id` | Update project |
| DELETE | `/api/projects/:id` | Delete project |
| POST | `/api/projects/:id/members` | Add member |
| DELETE | `/api/projects/:id/members/:userId` | Remove member |
| GET | `/api/projects/:id/activity` | Get activity log |

### Tasks
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/projects/:pId/tasks` | List tasks (filterable) |
| POST | `/api/projects/:pId/tasks` | Create task |
| GET | `/api/projects/:pId/tasks/:id` | Get task with comments |
| PUT | `/api/projects/:pId/tasks/:id` | Update task |
| DELETE | `/api/projects/:pId/tasks/:id` | Delete task |
| POST | `/api/projects/:pId/tasks/:id/comments` | Add comment |
| DELETE | `/api/projects/:pId/tasks/:id/comments/:cId` | Delete comment |

### Dashboard
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/dashboard` | Full dashboard stats |
| GET | `/api/dashboard/search?q=query` | Global search |

---

## ✨ Features
- JWT authentication with 7-day tokens
- Role-based access (Admin / Project Owner / Project Admin / Member)
- Kanban board with drag-and-drop
- List view with filtering and search
- Task comments
- Time tracking (estimated vs actual hours)
- Task tags
- Overdue detection
- Dashboard with charts (recharts)
- Global search across projects & tasks
- Activity log
- Rate limiting & security headers
- Responsive design
