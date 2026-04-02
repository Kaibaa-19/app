# CrownQuest — PRD

## Overview
CrownQuest is an AI-powered, gamified student productivity application. It helps students plan, track, and improve their studies through XP-based leveling, daily missions, streaks, and visual progress tracking.

## Architecture
- **Frontend**: React 19, React Router v7, TailwindCSS, framer-motion, lucide-react, Recharts, shadcn/ui
- **Backend**: FastAPI (Python), Motor (async MongoDB), JWT via PyJWT, bcrypt
- **Database**: MongoDB (motor async driver)
- **Auth**: JWT httpOnly cookies (email/password)
- **Hosting**: Emergent platform (preview.emergentagent.com)

## User Personas
- High school / college students (13-25) preparing for exams
- Self-studiers who need structure and motivation
- Students who respond well to game-like reward systems

## Core Requirements (Static)
1. Secure authentication (register/login/logout/forgot-password)
2. Study Planner with calendar and color-coded task status
3. Study Timer with regular and Pomodoro modes
4. Gamification: 100 levels, XP, coins, streaks, badges, missions
5. Dashboard with overview of all stats
6. User profile with level, XP, streak display
7. Dark/light mode toggle

## What's Been Implemented

### Phase 1 MVP (April 2026)
- JWT auth (register, login, logout, me, refresh, forgot-password, reset-password)
- Brute force protection (5 attempts → 15 min lockout)
- Admin seeding (admin@crownquest.app / admin123)
- Study Planner CRUD, Study Timer sessions, Gamification stats/missions/leaderboard
- XP system, level calculation, rank tiers, badges, streak tracking
- Dashboard, Profile pages + dark/light mode

### Phase 2 - AI Hub + Social + Analytics (April 2026)
- **AI Hub** (`/ai-hub`): 7 specialized AI agents (CrownAI, Astra, Schedra, Qubit, Insighta, Ignis, XPulse), persistent chat sessions in MongoDB, GPT-4o powered, multi-session management
- **Social System** (`/social`): Friend search, send/accept/reject friend requests, friends list with stats, weekly XP leaderboard, 1-to-1 DM chat (5s polling)
- **Analytics** (`/analytics`): Daily study bar chart (recharts), subject breakdown, period filter (today/week/month/all), level/XP card, task completion, session stats
- **Navigation**: Updated to 8 items (Dashboard, Planner, Timer, AI Hub, Social, Analytics, Progress, Profile)

### Backend (server.py)
- JWT auth (register, login, logout, me, refresh, forgot-password, reset-password)
- Brute force protection (5 attempts → 15 min lockout)
- Admin seeding on startup (admin@crownquest.app / admin123)
- Study Planner CRUD (/api/planner/tasks)
- Study Timer sessions (/api/timer/sessions, /api/timer/stats)
- Gamification stats, missions, leaderboard (/api/gamification/*)
- XP auto-award: 10 XP per 25 min study, 25 XP per task completion
- Level calculation: progressive (100*n XP per level)
- Rank tiers: Starter → Learner → Thinker → Focused → Achiever → Strategist → Scholar → Expert → Elite → Legend
- Daily missions auto-generated: study 60 min, complete Pomodoro, complete 2 tasks
- Badge system: First Decade (Lv10), Quarter Century (Lv25), Half Century (Lv50), Elite Scholar (Lv75), Legend (Lv100)
- Streak tracking (consecutive daily study)
- Leaderboard (top 20 by XP)

### Frontend
- Landing page with hero, features grid, rank progression, CTA
- Auth page: login/register toggle, forgot password
- Dashboard: XP bar, stat cards, daily missions, today's tasks, quick actions, week stats, recent sessions
- Study Planner: Month calendar with task dots, task CRUD, status color coding
- Study Timer: Regular + Pomodoro modes, subject selector, start/pause/reset, save with XP notification
- Gamification: Level card, rank tiers, badges, daily missions, leaderboard
- Profile: Avatar/initials, XP bar, edit username/profile pic, stats, badges
- Navbar: CrownQuest logo, nav links, level display, logout, theme toggle
- Dark/light mode (default: dark)
- Framer Motion animations

## Backlog — P0 (Critical, Next Phase)
- [ ] Google Social Login (Emergent-managed OAuth)
- [ ] Phone number + OTP authentication
- [ ] Email verification on signup

## Backlog — P1 (Important)
- [ ] AI Chatbot (GPT-based, multi-tab, doubt solving, notes generation)
- [ ] Test Generation System (subject/board/difficulty → question paper)
- [ ] PYQ Analysis (chapter frequency ranking)
- [ ] Test Performance Analytics (score, accuracy, time, AI feedback)
- [ ] Study Rooms (live group sessions)

## Backlog — P2 (Enhancement)
- [ ] Social system (add friends, friends leaderboard)
- [ ] 1-to-1 and group chat
- [ ] Custom avatar builder (Ghibli-style)
- [ ] Coins Store (avatar items, themes, streak freeze, XP boosts)
- [ ] Focus Mode (distraction-free, ambient sounds)
- [ ] Notes + Flashcards (AI converts notes to flashcards)
- [ ] Rank predictor
- [ ] Scan & solve feature (image upload)
- [ ] Weekly leaderboard reset
- [ ] Advanced analytics (heatmap, consistency score, weak subject detection)
- [ ] AI auto-scheduler (input exam date → generate study plan)
- [ ] Push notifications / anti-procrastination alerts

## Next Tasks
1. Add Google OAuth login
2. Implement AI Chatbot (GPT-4o via Emergent Universal Key)
3. Build Test Generation System
4. Add AI study plan generator (input exam date)
5. Implement social/friends system
