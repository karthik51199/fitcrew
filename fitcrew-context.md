# FitCrew — Context & Design Knowledge

---

## What FitCrew Is

A fitness accountability + social app for small friend groups (5-7 people). Built as a PWA (Progressive Web App) using React (JavaScript, no TypeScript) + Vite + Supabase. No app store needed — works in the browser, installable to home screen.

FitCrew is not a workout planner, calorie counter, or personal trainer. It's the glue that keeps a group of friends showing up for their own fitness journeys — together.

---

## The Two Goals (North Star)

Every feature must serve at least one of these:

1. **Each individual should be motivated to keep their fitness journey**
2. **The group should be motivated as a whole**

If a feature serves neither, it gets cut. If it serves both, it's a priority.

---

## Target Audience

A group of 5-7 friends who want to stay fit together. Not gym bros, not elite athletes — regular people who want accountability. The admin is the friend who set up the app (usually the most motivated person in the group). Some members might need a payment to join (admin controls access through hold/lock features).

---

## Tech Stack

- **Frontend:** React + Vite (PWA) — JavaScript only, no TypeScript
- **Backend:** Supabase (auth, database, real-time subscriptions)
- **Auth:** Username + 6-digit PIN (no email, no password, no OTP)
- **Data:** All data lives in Supabase — no localStorage (must work across devices)
- **First user = admin** automatically

---

## Research That Shaped the Design

### Why people quit fitness apps

- 71% of fitness app users quit by month 3 (RunRepeat, 2021). The #1 reason is logging fatigue — too much manual input becomes a chore.
- UCL/Loughborough study (2025, British Journal of Health Psychology): analyzed ~60,000 social media posts about fitness apps. Found apps create shame, guilt, and feelings of failure — the exact opposite of motivation. Users became "preoccupied with missing app targets and losing streaks, which led to greater discouragement."
- Nir Eyal: "The fitness app industry has relied too heavily upon game-like incentives. When the novelty of extrinsic prizes like points, leaderboards, and step counts wear off, the experience becomes monotonous and users quit."
- Users who tracked their activity did MORE of it — but enjoyed it LESS (UCL study). Tracking can shift focus from the activity itself to "hitting numbers."

### What makes people continue exercising

- Donovan & Francas: 60%+ of people START exercising for aesthetic reasons (weight loss, looking good). But those who CONTINUE past 3 months do it for psychological reasons — because it feels good mentally. This is why FitCrew includes a mood tracker framed as the exercise-feeling connection.
- Personal improvement over time is users' #1 favorite feature (Strava user research). People love seeing proof they're getting better. This led to the Personal Bests feature.

### Streaks and habit formation

- Duolingo: users who maintain a 7-day streak are 3.6x more likely to stay engaged long-term.
- Duolingo's Streak Freeze feature reduced churn by 21% for users at risk of losing their streak.
- University of Pennsylvania & UCLA study: offering people "slack" (flexibility) in pursuing goals is MORE motivating than having rigid rules. This is why FitCrew has 2 rest days per week — rest is part of the plan, not a failure.
- Duolingo's streak freeze increased daily active learners by 0.38% — small percentage, huge at scale.
- When Duolingo introduced an iOS widget showing streaks, user commitment increased by 60%.
- Streaks leverage loss aversion: people are more motivated to avoid losing progress than to gain rewards.
- Risk: by 2022, most Duolingo users were "logging in so they didn't lose" — hollow engagement. Streaks can become a grind if they're the ONLY motivator. FitCrew addresses this with multiple overlapping loops (streaks + leaderboard + challenges + badges + personal bests).

### Small group accountability

- Small groups (3-10 people) see 73% higher completion rates vs solo efforts.
- 95% of people who started a weight-loss program with friends completed it, vs 76% alone. The friend group was also 42% more likely to maintain their results.
- "No shows and cancellations get noticed by others and positive peer pressure can help curtail the urges to skip a workout or quit."
- Strava data: grouped activities get TWICE the kudos (likes) of solo adventures.
- 55% of Gen Z athletes say social connection is their top reason for joining a fitness group.
- Sociologist Mark Granovetter's research: small accountability groups of acquaintances sometimes outperform groups of close friends — less enabling behavior ("Oh, it's okay, skip today").

### Social features and kudos

- Strava study (Dutch running clubs, 329 members): receiving kudos induced runners to run MORE and more OFTEN. Athletes adjusted their behavior to match their "kudos-friends."
- Strava users open the app 35+ times per month — more than 2x competitors. Peak usage is evenings (checking friends' activities, not logging workouts).
- Strava review analysis: "challenges" correlates strongest with "friends," "community," "share," and "social" — challenges are about connection, not just personal goals.
- Across all generations, the #1 reason for exercising with others is social connection (Strava 2024 Year in Sport report).

### Gamification lessons

- Duolingo: XP leaderboards drive 40% more lesson completion per week. Introducing leagues increased completion by 25%.
- Badges boost completion rates by 30% (Duolingo data).
- Duolingo's approach: progressive disclosure — don't dump all features on day 1. Reveal leagues, quests, and mechanics gradually as users build context.
- Quick early wins are critical: Duolingo's first lessons are short, give immediate feedback, and create "perceived competence" in seconds.

---

## Design Principles

### 1. Effort > taps
Workouts always earn the most XP. Someone who exercises hard should always be ahead of someone who just logs meals and taps buttons. The XP system is deliberately weighted: a 45-min intense run (115 XP) > logging all 4 clean meals (80 XP).

### 2. No shame, ever
The app never uses fear, guilt, or shame. No "You failed," no "Your streak is at risk," no red warning screens. Streak messaging is always encouraging: "Keep it going!" not "Don't break it!" The UCL study proved shame makes people quit, not try harder.

### 3. Minimal friction
Every tracker is designed for speed. Meals = one tap per meal (toggle only, text optional). Water = tap "+" a few times. Mood = one tap. Sleep = two time pickers + stars. The 5/5 daily completion takes under 2 minutes total.

### 4. Social actions stay pure
Nudges and reactions earn zero XP. You nudge a friend because you want them to show up, not for 5 XP. Strava's kudos work precisely because they're genuine social gestures with no points attached. Badges (Cheerleader, Motivator) reward social behavior over time instead.

### 5. Multiple overlapping loops
No single mechanic carries all the retention weight. Streaks drive daily opens. The weekly leaderboard resets create fresh competition every Monday. Challenges are time-bound events. Badges are long-term milestones. Personal bests celebrate improvement. If any one loop gets stale, others keep the user engaged.

### 6. The group is the product
FitCrew with one person is a mediocre tracker. FitCrew with 5-7 friends is accountability magic. Every feature is designed for a small group: Today's Squad (who logged?), leaderboard (who's ahead?), challenges (let's do this together), nudges (hey, log something), group badges (we all did it).

---

## XP System — Math & Rationale

### Hierarchy (most → least XP)
1. Workouts (up to 200 XP each) — real physical effort
2. Meals (up to 80 XP/day) — food accountability
3. 5/5 completion bonus (50 XP) — logging everything
4. Water (5 per bottle + 10 bonus at goal = 30 at default 4-bottle goal) — hydration habit
5. Sleep (up to 25 XP) — recovery tracking
6. Mood (up to 15 XP) — mental health connection
7. Weight (10 XP) — long-term trend tracking

### Daily streak XP: capped at +200/day
Old cap was +500/day. At that level, a 50-day streaker who logged ONE mood entry earned more than someone who did a full workout + all meals + water. The streak INVERTED the effort hierarchy. New cap of +200 keeps streaks meaningful (40% of daily logging) without overpowering actual fitness effort. The flame color change (orange → blue → purple) is the real streak deterrent, not XP.

### Weekly streak XP: capped at +300/week
Same logic. Prevents streak income from inflating the leaderboard beyond what daily effort can match.

### Social XP: zero
Removed nudge XP (+5) and reaction XP (+2) to keep social actions genuine. Badges reward social behavior over time instead (Cheerleader: 30 reactions, Motivator: 10 nudges).

### Perfect day calculation
A perfect day (day 20+ streak, with weight): mood+journal (15) + sleep+goal (25) + 4 clean meals+bonus (80) + 45-min intense run (115) + water at 4-bottle goal (30) + 5/5 bonus (50) + weight (10) + streak (200 cap) = ~525 XP. Without weight: ~515. At day 1 streak without weight: ~325. Range: 335-525 depending on streak length and whether weight is logged that day.

### Level progression
Level 10 (~33,000 XP) takes about 2.5 months at ~400 XP/day average. Level 20 (550,000 XP) is a multi-year journey. Early levels come fast (multiple in the first week) to provide quick wins.

---

## Features That Were Rejected (and Why)

### Daily spin wheel — REMOVED
Rewarded tapping a button, not exercising. Getting +100 XP from luck cheapened a 130 XP gym session. Entirely solo — zero group interaction. Redundant as a daily hook (streaks, Today's Squad, nudges already drive daily opens).

### Streak shields — REMOVED
Only earned from the spin (which was removed). With 2 rest days/week + streak recovery (24hr window, 100 XP), the safety net is already generous. Shields on top meant you could miss 5 days/week — too forgiving for an accountability app.

### 2x XP boost — REMOVED
Came from the spin. Created artificial urgency from a random event. "I got a boost, quick log everything!" isn't real motivation.

### Invite codes — REMOVED
Unnecessary friction. The admin lock toggle (block all new signups) achieves the same gate without codes to share.

### Per-action social XP — REMOVED
Nudges (+5 XP) and reactions (+2 XP) turned social gestures into XP farming. Strava proves kudos work without points. Badges reward the behavior over time instead.

### Weekend warrior bonus (+25 XP) — REMOVED
Redundant with the streak system. If you skip both weekend days, you burn both rest days — that's already a strong incentive. +25 XP was noise.

### Sleep tags (Restless, Deep, Dreams, Insomnia) — REMOVED
Extra data entry with zero payoff. No feature used the tags, they didn't appear in charts, didn't affect XP. Quality stars already capture sleep quality. Research: excessive manual input kills retention.

### Calorie counting — NEVER CONSIDERED
Calorie tracking is the #1 source of shame in fitness apps (UCL study). MyFitnessPal was mentioned in more negative social media posts than any other app. FitCrew uses clean/junk toggle instead — one tap, no math, no guilt about specific numbers.

---

## Tone & Language Rules

- **Never shame.** No "You failed," "You missed your goal," "Your streak is at risk." Always encouraging: "Keep it going!", "Your streak is waiting!", "Rest day or forgot?"
- **Never fear.** No red warnings, no pulsing alerts, no countdown urgency.
- **Celebrate effort.** Personal bests, flame upgrades, level-ups, group badges — all celebrations, never punishments.
- **Rest is part of the plan.** 2 rest days/week are built into the streak system. Taking a rest day is not a failure — it's planned recovery.
- **Streak language:** "Your 23-day streak 🔥" (proud), never "Your streak is about to break!" (fear).
- **Nudge language:** Pre-set messages are playful: "Get moving!", "Your turn!", "The leaderboard misses you!" — never nagging or guilt-tripping.

---

## Key Design Decisions

### Weight is NOT a daily tracker
Weight fluctuates daily due to water retention, meals, time of day. Daily weigh-ins create anxiety. Weight is recommended 1-2x/week, earns XP but does NOT count toward the daily 5/5 completion bonus. Trend is based on last 3-4 entries, not single measurements.

### Meal text is optional — the toggle is the feature
The clean/junk toggle is the core action. One tap logs the meal. Text descriptions are optional extras for memory. Downstream features (charts, leaderboard spotlights, badges) all use clean/junk data, never the text. Making text required would be asking users to type 4 descriptions every day forever — the definition of logging fatigue.

### Level titles are the identity, not numbers
"Iron Will" is displayed prominently. The level number (8) is shown subtly inside the XP bar. Nobody says "I'm Level 8." They say "I just hit Beast Mode." The title IS the identity.

### Today's Squad hides held users
Users on hold can't log, so they'd be a permanent gray circle. A gray circle that can never turn green is demoralizing for the group. Held users are hidden from the squad row — only active members are visible.

### The leaderboard gets a primary tab
Leaderboard is one of the 5 bottom tabs (not buried in a submenu). It's checked daily and serves both goals: individual (where do I rank?) and group (who's ahead this week?). Weekly resets keep it fresh.

### Challenges have three modes for different dynamics
Competitive (personal glory), Team (collective success), Head-to-head (personal rivalry). Each creates a different social dynamic: envy, solidarity, or direct competition. All three are valuable in a 5-7 person group.

---

## Edge Cases & Rules

### What counts as "logged" for streaks
Any single action in any tracker = logged day. One meal toggle, one water bottle, one mood tap — any of these counts. Weight logging also counts for streaks (but not for the 5/5 completion bonus).

### What counts as "all-clean meals"
Every meal you logged that day was marked clean. If you logged 3 meals and all 3 were clean, that's an all-clean day. You don't need to log all 4 — you just can't have any logged as junk.

### Streak recovery
24-hour grace window after a streak breaks. Costs 100 XP (flat, regardless of streak length). Can only be used once per break. Does NOT apply to admin holds — if your streak broke while on hold, it's gone.

### Group badges and held users
Held users are excluded from group badge calculations. If 5 of 6 members are active and all 5 logged today, that's a Full House — the held 6th member doesn't block it.

### Team challenges and held users
Held users can't log, so they're excluded from team challenge participation counts. "5/5 active members on track" not "5/6 total members."

### Rest days
2 per week (Monday to Sunday). Refill every Monday. Rest days are consumed automatically on skipped days. Rest days on the dashboard are hidden until at least 1 is used — no noise when everything is fine.

### Admin deleting a user
Permanent and total. All user data is wiped: workouts, meals, streaks, XP, badges, challenge history, feed items, reactions, comments. The user vanishes from leaderboards, Today's Squad, and the activity feed. Requires admin PIN confirmation. Cannot be undone. This is different from a user deleting their own account (which they do from Settings) — the admin can do it from the admin panel for any user.

### Admin powers
Three core actions on any user: delete (permanent data wipe), hold/unhold (read-only toggle), promote/demote admin. The admin panel has a search bar at the top to find users by username. Multiple admins are allowed. The last remaining admin cannot demote or delete themselves — they must promote someone else first.

### Deleted user in active challenges
If a deleted user was in an active challenge, they're removed from it. Competitive challenges recalculate without them. Team challenges adjust the member count (e.g., "4/4 active members" instead of "4/5"). Head-to-head challenges against the deleted user end with no winner — both sides get participation XP.

---

## Metrics That Matter (for the admin)

The admin panel has a search bar at the top to find any user by username, plus three health indicators:
1. **Inactive alerts**: who hasn't logged in 3+ days
2. **Streak check**: who hasn't logged today and has no rest days left
3. **Weekly engagement bars**: how many days each member logged this week

These are designed for the admin to take action (personal nudge outside the app, check in on someone, hold or delete inactive members) — not for surveillance or ranking.
