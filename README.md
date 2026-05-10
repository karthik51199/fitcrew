# FitCrew

A fitness accountability PWA for small friend groups. Track workouts, meals, water, mood, and sleep. See how your crew is doing on the leaderboard, earn badges, maintain streaks, and challenge each other. It's a Progressive Web App, so it's installable from the browser, works on phones, and doesn't need an app store. Designed for groups of 5-7 friends.

> For the full product spec, see [fitcrew-feature-plan.md](fitcrew-feature-plan.md). For design rationale and research, see [fitcrew-context.md](fitcrew-context.md).

## Features at a Glance

- **5 daily trackers**: workout, meals (clean/junk toggle), water, mood, sleep. Plus a separate weight tracker
- **XP and leveling**: 20 levels from Couch Potato to Immortal, effort-weighted (workouts earn the most)
- **25 badges** across 6 tiers: starter, effort, social, rare, legendary, group
- **Streaks**: daily and weekly, 2 rest days/week built in, streak recovery (24h window, costs 100 XP), flame upgrades (orange > blue > purple)
- **Leaderboard**: weekly XP resets every Monday, all-time board, spotlights (most workouts, longest streak, biggest climber, cleanest eater)
- **3 challenge modes**: competitive, team, and head-to-head
- **Activity feed**: real-time with reactions and comments
- **Today's Squad**: who logged today, who needs a nudge
- **Personal bests**: auto-detected and celebrated in the feed
- **Admin panel**: user management, health indicators, registration lock, auto-hold for new signups
- **Dark/light theme**: system default with manual toggle
- **PWA**: installable, works offline-first for reads

## Tech Stack

- **Frontend:** React 19 + Vite 6, JavaScript only (no TypeScript)
- **Styling:** Tailwind CSS v4
- **Backend:** Supabase (PostgreSQL, Auth, Realtime, Storage)
- **Deploy:** Vercel (frontend) + Supabase Cloud (backend)
- **PWA:** vite-plugin-pwa with auto-update
- **Data:** All state lives in Supabase, no localStorage (works across devices)
- **No background jobs.** Weekly resets, streak checks, and leaderboard recalculations all run lazily on user action. The entire app runs on Supabase's free tier with no cron jobs or workers.

## Quick Start (Local Development)

### Prerequisites

- [Node.js](https://nodejs.org/) v18+ (tested with v20)
- [Docker](https://docs.docker.com/get-docker/) - any Docker runtime works (Docker Desktop, Rancher Desktop, Colima, etc.)
- [Supabase CLI](https://supabase.com/docs/guides/cli/getting-started) - `npm install -g supabase`

### Step 1: Clone and install

```bash
git clone https://github.com/your-username/fircrew.git
cd fircrew
npm install
```

### Step 2: Start local Supabase

Make sure Docker is running, then:

```bash
npx supabase start
```

This takes 1-2 minutes the first time (downloads Docker images). When done, you'll see output like:

```
API URL: http://localhost:54321
anon key: <your-anon-key>
service_role key: <your-service-role-key>
Studio URL: http://localhost:54323
```

Save the **API URL** and **anon key**. You'll need them next.

### Step 3: Run migrations

```bash
npx supabase db reset
```

This applies all 6 migration files from `supabase/migrations/` in order, setting up tables, RLS policies, functions, triggers, and the avatars storage bucket.

### Step 4: Set up environment variables

```bash
cp .env.example .env.local
```

Edit `.env.local` and paste in the values from Step 2:

```env
VITE_SUPABASE_URL=http://localhost:54321
VITE_SUPABASE_ANON_KEY=<your-anon-key>  (the anon key from supabase start)
```

### Step 5: Run the app

```bash
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

### Step 6: Create your account

Sign up with any username and a 6-digit PIN. The first user to sign up becomes the admin automatically.

### Troubleshooting

| Problem | Fix |
|---|---|
| `supabase start` fails | Make sure Docker is running (`docker ps` should work) |
| Port 54321 in use | Another Supabase instance is running. Run `npx supabase stop` first |
| Migrations fail | Check that no local DB exists yet. `npx supabase db reset` wipes and re-applies all migrations |
| `.env.local` not picked up | Restart the Vite dev server after editing env vars |

## Production Deployment

### Part A: Supabase Cloud

1. Create an account at [supabase.com](https://supabase.com)
2. Create a new project. Pick a name, generate a strong database password (save it), choose the region closest to your users
3. Wait for provisioning (~2 minutes)
4. Go to **Settings > API** and copy your **Project URL** and **anon key**
5. Find your project ref. It's the subdomain in your project URL (e.g., `abcdefghijkl` from `https://abcdefghijkl.supabase.co`)
6. Link and push migrations:

```bash
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```

7. Verify in [Supabase Studio](https://supabase.com/dashboard) that all tables, RLS policies, functions, and the `avatars` storage bucket are present

> The `avatars` storage bucket is created automatically by the migrations. No manual setup needed.

### Part B: Supabase Auth

FitCrew uses a custom username + PIN flow (not email/password). Internally, it maps usernames to `username@fitcrew.local` email addresses with the PIN as the password. No auth provider configuration needed beyond the defaults.

If Supabase sends confirmation emails to `@fitcrew.local` addresses (it shouldn't since they're not real), go to **Authentication > Email Templates** and disable email confirmations.

### Part C: Deploy to Vercel

1. Push the repo to GitHub (or GitLab/Bitbucket)
2. Sign up at [vercel.com](https://vercel.com) and import the repo
3. Vercel auto-detects Vite. Verify the framework preset is **Vite**
4. Set environment variables in the Vercel dashboard:

| Variable | Value |
|---|---|
| `VITE_SUPABASE_URL` | Your Supabase project URL (e.g., `https://abcdefghijkl.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase anon key |

5. Deploy. First build takes ~2 minutes
6. In Supabase, go to **Settings > API > CORS Allowed Origins** and add your Vercel domain (e.g., `https://fircrew.vercel.app`)
7. Open the deployed URL and sign up as the first user (becomes admin)
8. Test PWA install on mobile: open the URL on your phone, tap the browser menu, hit **Add to Home Screen**

## Environment Variables

| Variable | Required | Description | Example |
|---|---|---|---|
| `VITE_SUPABASE_URL` | Yes | Supabase project URL | `http://localhost:54321` (local) or `https://xxx.supabase.co` (cloud) |
| `VITE_SUPABASE_ANON_KEY` | Yes | Supabase public anon key | `<your-anon-key>` |

> The anon key is safe to expose in client-side code. It's a public key scoped by RLS policies. The **service role key** must never appear in frontend code or be committed to git.

> Never commit `.env.local` to git. Only `.env.example` (with placeholder values) is tracked.

## Project Structure

```
src/
├── components/
│   ├── admin/          # AdminSettings, GroupHealth, MemberList, UserActions
│   ├── auth/           # PinPad, UsernameInput
│   ├── charts/         # Workout/Meal/Mood/Sleep/Water/Weight/XP charts, WeeklySummary
│   ├── dashboard/      # Greeting, LevelBar, StreakBlock, TodaysSquad, DailyTiles, etc.
│   ├── feed/           # FeedItem, ReactionBar, CommentSection
│   ├── layout/         # BottomNav, BottomSheet, PageLayout
│   ├── leaderboard/    # LeaderboardRow, Spotlights
│   ├── profile/        # BadgeShowcase, StatsGrid
│   ├── shared/         # Avatar, ConfirmDialog, FlameIcon, XPPopup
│   └── trackers/       # WorkoutLogger, MealLogger, WaterTracker, MoodTracker, SleepLogger, WeightLogger
├── constants/          # badges.js, levels.js, streaks.js, xp.js
├── contexts/           # AuthContext, ProfileContext, RealtimeContext
├── hooks/              # 15 custom hooks (useWorkouts, useMeals, useStreaks, useBadges, etc.)
├── pages/              # 13 pages (Home, Feed, Leaderboard, Charts, Profile, Settings, etc.)
├── utils/              # dateUtils, formatters, levelUtils, xpCalculator, challengeProgress
├── App.jsx             # Route definitions, auth guards
├── main.jsx            # Entry point (StrictMode + BrowserRouter)
├── index.css           # Theme variables, animations, safe-area padding
└── supabaseClient.js   # Single Supabase client instance

supabase/migrations/
├── 001_foundation.sql      # Profiles, auth, RLS, storage bucket, login lockout
├── 002_trackers.sql        # Workouts, meals, water, mood, sleep, weight tables
├── 003_streaks_badges.sql  # Streak logic, badge definitions, XP functions
├── 004_social.sql          # Feed, reactions, comments, nudges
├── 005_challenges.sql      # Challenge tables, participants, progress tracking
└── 006_admin.sql           # Admin functions, app settings

simulations/                # XP/streak/badge simulation scripts (npm run sim:all)
```

## Database and Migrations

Migrations live in `supabase/migrations/` and are applied in filename order.

```bash
# Create a new migration
npx supabase migration new description_of_change

# Apply all migrations locally (wipes local DB and re-applies from scratch)
npx supabase db reset

# Apply new migrations to cloud (after linking)
npx supabase db push
```

> `db reset` is destructive. It drops and recreates all tables. Use it locally only. For cloud, use `db push` which applies only new migrations.

## Admin

The first person to sign up becomes admin automatically. Admin capabilities:

- **Hold/unhold users**: held users are read-only (can view but can't log, react, nudge, or challenge)
- **Delete users**: requires PIN confirmation, permanently wipes all their data, irreversible
- **Promote/demote admins**: multiple admins allowed, last admin cannot demote themselves
- **Lock registration**: blocks all new signups
- **Auto-hold new users**: new signups start on hold until admin activates them
- **Health dashboard**: inactive alerts (3+ days), streak-at-risk users, weekly engagement bars

## Simulations

The `simulations/` folder contains scripts that validate XP calculations, streak logic, badge awards, and edge cases without needing a running app or database.

```bash
npm run sim:basic          # Core XP math
npm run sim:medium         # Streaks and rest days
npm run sim:hard           # Badges, caps, edge cases
npm run sim:comprehensive  # Full scenario simulation
npm run sim:all            # Run all 4 in sequence
```

## Scaling Limits (Free Supabase Tier)

| Constraint | Hard limit | What it means |
|---|---|---|
| Realtime connections | 200 concurrent | ~2,000 total users. Fitness apps have short sessions, so only ~10% are online at once |
| Database storage | 500 MB | Binding constraint. See table below |
| Monthly active users | 50,000 logins/month | Not a real constraint for small groups |
| File storage | 1 GB | Avatars are tiny, not a concern |

Each active user generates ~7 KB/day across all trackers, feed items, reactions, and indexes. At 70% daily engagement:

| Users | Time to exhaust 500 MB |
|---|---|
| 50 | 5+ years |
| 100 | ~3 years |
| 200 | ~1.5 years |
| 500 | ~7 months |

For a friend group under 50, the free tier lasts years. Past 200, plan to upgrade to Supabase Pro ($25/month), which also unlocks cron jobs and higher limits across the board.

## License

PolyForm Noncommercial License 1.0.0. See [LICENSE](LICENSE) for details.

Free to use, fork, and modify for personal and noncommercial purposes. For commercial use, contact [your-email@example.com].
