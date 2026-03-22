# EisenDo — Development Plan
> From static prototype → production-ready app with real user profiles

## Project Context
- **Stack:** React 18 (CRA), JavaScript, deployed via `gh-pages`
- **Current state:** Static UI with hardcoded data (Alex Rivera profile, mock tasks, badges)
- **Target:** Real user auth, persistent profiles, live task data, public deployment

---

## Phase 1 — Foundation & Auth
> Goal: Replace static data with real user identity

### Task 1.1 — Add routing
- Install `react-router-dom`
- Create route structure: `/`, `/login`, `/register`, `/home`, `/profile`
- Add a protected route wrapper that redirects unauthenticated users to `/login`

### Task 1.2 — Choose and integrate auth provider
- Integrate **Supabase Auth** (free tier, handles email/password + OAuth)
  - `npm install @supabase/supabase-js`
  - Create `src/lib/supabase.js` client singleton
- Implement signup with email + password
- Implement login page
- Implement logout
- Store session in React context (`AuthContext`)

### Task 1.3 — User profile schema
- Create `profiles` table in Supabase:
  ```
  id (uuid, FK → auth.users)
  display_name (text)
  tagline (text)  ← "Productivity enthusiast"
  status (text)   ← "Focused", "Available", etc.
  avatar_url (text)
  streak (int)
  created_at (timestamp)
  ```
- Enable Row Level Security (RLS): users can only read/write their own row
- Auto-create profile row on signup via Supabase database trigger

### Task 1.4 — Profile creation flow
- Build `/register` → after email verification, redirect to `/profile/setup`
- Profile setup form: display name, tagline, status picker
- On submit, write to `profiles` table and redirect to `/home`

**DONE when:** A new user can sign up, fill in their profile, and see their real name on the home screen instead of "Alex Rivera"

---

## Phase 2 — Live Task Data
> Goal: Replace hardcoded Eisenhower matrix tasks with real persistent data

### Task 2.1 — Tasks schema
- Create `tasks` table in Supabase:
  ```
  id (uuid)
  user_id (uuid, FK → profiles.id)
  title (text)
  quadrant (enum: 'do' | 'schedule' | 'delegate' | 'eliminate')
  due_date (date)
  is_done (boolean, default false)
  created_at (timestamp)
  ```
- RLS: users only see their own tasks

### Task 2.2 — Task CRUD hooks
- Create `src/hooks/useTasks.js` — fetch tasks by quadrant for current user
- `addTask(title, quadrant, due_date)`
- `toggleTask(id)` — mark done/undone
- `deleteTask(id)`

### Task 2.3 — Wire up Home screen
- Replace hardcoded `Do / Schedule / Delegate / Eliminate` lists with live data
- The `+` FAB button opens an add-task modal with quadrant picker
- Daily Progress bar: `completed / total` from today's tasks
- "2 urgent tasks need attention" banner: count of undone `do` quadrant tasks

### Task 2.4 — Stats & streak logic
- On each task completion, update `profiles.streak` via a Supabase function or client-side logic:
  - If last completion was yesterday → increment streak
  - If today → no change
  - If gap > 1 day → reset to 1
- Today's stats card: pull from today's completed/total task counts
- "This Week" bar chart: query tasks grouped by `date(created_at)` for last 7 days

**DONE when:** Tasks created in the app persist across sessions and the stats reflect real usage

---

## Phase 3 — Profile Page
> Goal: Make the Profile screen fully dynamic (currently 100% static)

### Task 3.1 — Profile edit
- Load real data from `profiles` table into the Profile screen
- Inline edit for display name, tagline, status
- Avatar upload: use Supabase Storage bucket (`avatars/`)
  - On upload, write public URL back to `profiles.avatar_url`

### Task 3.2 — Badges system
- Create `badges` table:
  ```
  id, key (text), label (text), description (text), icon (text)
  ```
- Create `user_badges` junction table:
  ```
  user_id, badge_key, earned_at
  ```
- Seed static badge definitions (Speed Runner, 7-day streak, etc.)
- Write a `checkAndAwardBadges(userId)` function called after task completion
- Profile page: render earned badges from `user_badges`

### Task 3.3 — Weekly chart on profile
- Re-use the "This Week" bar chart component from Home
- Show per-quadrant breakdown as color-coded bars matching the app's palette

**DONE when:** The Profile page shows real earned badges, real stats, and an editable name/avatar

---

## Phase 4 — Polish & Pre-launch
> Goal: App is solid enough for real users

### Task 4.1 — Loading & error states
- Add skeleton loaders for task lists and stats cards
- Add error boundary around main routes
- Empty state illustrations for each quadrant when no tasks exist

### Task 4.2 — Responsive / PWA
- Audit layout at 375px, 390px, 430px (common mobile widths)
- Add `manifest.json` and service worker for installability
- Add `apple-touch-icon` and theme color meta tags

### Task 4.3 — Environment config
- Move Supabase URL + anon key to `.env` variables (`REACT_APP_SUPABASE_URL`, etc.)
- Add `.env.example` to repo
- Ensure `.env` is in `.gitignore`

### Task 4.4 — GitHub Actions CI
- Add `.github/workflows/deploy.yml`:
  - On push to `main`: run `npm run build` → deploy to `gh-pages`
  - Inject env vars from GitHub repository secrets

### Task 4.5 — Custom domain (optional)
- Add `CNAME` file to `/public` with your domain
- Configure DNS A/CNAME records pointing to GitHub Pages IPs

**DONE when:** App builds cleanly in CI, env vars are never committed, and the app is installable as a PWA

---

## Phase 5 — Launch Readiness
> Goal: Safe for public users

### Task 5.1 — Security audit
- Verify all Supabase RLS policies are enabled and tested
- Confirm no user can read/write another user's tasks or profile
- Rate-limit auth endpoints in Supabase dashboard

### Task 5.2 — Legal pages
- Add `/privacy` and `/terms` routes with basic static content
- Link in app footer

### Task 5.3 — Feedback mechanism
- Add a simple "Send feedback" link (mailto or a Tally/Typeform embed)

### Task 5.4 — Monitoring
- Add Sentry (free tier) for error tracking: `npm install @sentry/react`
- Initialize in `src/index.js` with DSN from env var

**DONE when:** App is live at public URL, errors are tracked, and there are no exposed RLS gaps

---

## Quick Start (after cloning)

```bash
git clone https://github.com/Sahasri0/eisendo.git
cd eisendo
npm install
cp .env.example .env   # fill in Supabase keys
npm start
```

---

## Dependency Summary

| Package | Purpose |
|---|---|
| `react-router-dom` | Client-side routing |
| `@supabase/supabase-js` | Auth + database + storage |
| `@sentry/react` | Error monitoring |
| `gh-pages` | Already present — deployment |

---

## Status Tracker

| Phase | Status |
|---|---|
| Phase 1 — Auth & Profiles | ⬜ NOT STARTED |
| Phase 2 — Live Task Data | ⬜ NOT STARTED |
| Phase 3 — Profile Page | ⬜ NOT STARTED |
| Phase 4 — Polish & PWA | ⬜ NOT STARTED |
| Phase 5 — Launch Readiness | ⬜ NOT STARTED |
