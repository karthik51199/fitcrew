# FitCrew — Feature Plan

---

## Login

- Open the app → you see the FitCrew logo and a username field
- Enter a username (3-20 characters, lowercase, letters + numbers + underscores)
- The app checks if that username exists:
  - **Existing user →** PIN pad appears with "Welcome back." Enter your 6-digit PIN
  - **New user →** PIN pad appears with "Create your PIN." Enter a 6-digit PIN → confirm it → account created
  - **Registration locked by admin →** "Registration is closed."
  - **Auto-hold enabled →** you can sign up, but your account starts on hold (read-only) until the admin activates you
- If you accidentally type someone else's username, you'll see their "Welcome back" screen — just tap back and try a different name
- No email, no password, no OTP — just username + PIN
- Works across all your devices — log in from your phone, tablet, or laptop with the same username + PIN
- First person to ever create an account becomes the admin automatically
- 5 wrong PIN attempts = 15-minute lockout (shows countdown timer)

---

## Home (Dashboard)

When you open the app, you see:

- **Greeting** — "Good morning, Alex" (changes by time of day)
- **Level title** — shows your current title like "Iron Will" with the level number (8) shown subtly inside the XP progress bar
- **XP progress bar** — shows how much XP you have and how far to the next level
- **Streak block** — daily streak with flame icon (color changes at milestones), weekly streak with calendar icon. Rest days remaining shown only when at least 1 is used (hidden when you haven't missed a day — no unnecessary noise). "Closest rival: Alex at 21 days" underneath. Encouraging nudge if streak needs attention
- **Today's Squad** — row of friend avatars: green ring = logged today, gray = not yet. Tap gray → instant nudge. Tap green → opens their profile. The most powerful motivator in the app
- **5 daily log tiles** in a grid — Workout, Meals, Water, Mood, Sleep. Each tile shows a green checkmark if already logged today. Tap any tile to open its logger
- **Weight tile** — smaller, separate from the daily tiles. Log whenever you want (recommended 1-2x per week). Shows your latest entry + trend arrow
- **Daily completion ring** — small circular progress showing "3/5 logged today" above the daily tiles. Fills up as you log each daily tracker. Hitting 5/5 triggers the +50 XP bonus
- **Active challenge card** — if a challenge is running, a compact card shows: challenge name, time remaining, your progress vs target. Tap to expand. Hidden when no challenges are active
- **Nudge banner** — if someone nudged you, a dismissable banner shows their message

---

## Tracking Features

### Workout Logger
- Pick a workout type: Yoga, Walk, Run, Meditation, Gym, Cycling, Swimming, Sports, or Other (with optional custom label, e.g., "Rock climbing")
- Set duration: tap a preset (15, 30, 45, 60, 90 min) or type a custom number
- Choose intensity: Light, Moderate, or Intense
- Distance field (km or miles) — appears only for Walk, Run, Cycling, and Swimming. Hidden for other types.
- Optional notes field
- See an XP preview before confirming (e.g., "Log workout · +115 XP")
- Confirm → animated XP popup flies up, logger closes

### Meal Logger
One screen, all 4 meals visible at once. The core action is one tap per meal — clean or junk.

- **4 meal rows stacked vertically**: Breakfast, Lunch, Dinner, Snack
- Each row has a **clean/junk toggle** (defaults to clean) and a **tap area to log**. Tap the row → meal is logged as clean. Want to mark it junk? Tap the toggle to flip before or after logging
- **Optional text field** — tap to expand and note what you ate. Nice for memory, not required for credit
- Logged meals show a green checkmark. Tap a logged row to update it (e.g., flip clean to junk if plans changed). All 4 logged = +20 XP bonus
- **Favorites bar at the top** — your starred meals appear as tappable chips (e.g., "🍳 Oats with banana"), sorted by how often you use them. Each chip remembers which meal slot it came from (breakfast/lunch/dinner/snack). Tap a chip → auto-fills that slot's text + toggle instantly
- Star icon appears when you add a description — tap to save that meal as a favorite for quick-add next time
- The whole thing takes 5 seconds (just toggles) or 30 seconds (with descriptions)

### Water Tracker
- Visual bottle that fills up as you add water
- Big "+" button to add 1 bottle (500ml). "−" button to remove one
- Shows current count vs goal (e.g., "3 / 4 bottles")
- Circular progress ring around the visual
- Default goal: 4 bottles (2 liters). Adjustable in settings (2–8 bottles)
- Each bottle tap shows "+5 XP" as feedback
- When you hit your goal: "Goal reached!" with a +10 XP bonus on top of your per-bottle XP

### Weight Logger
Not a daily tracker — log it when it makes sense (1-2 times per week is ideal). Daily weight fluctuations are noise, not progress.

- Large number input field
- Shows in kg or lbs (based on your settings)
- Mini sparkline chart of your last 7 entries
- Trend arrow based on your last 3-4 entries (not just the last one — single entries are noise): trending up (↑), down (↓), or stable (→)
- Max one entry per day — if already logged that day, it updates
- Earns +10 XP each time you log, but does NOT count toward the daily 5/5 completion bonus

### Mood Tracker
The one tracker that connects exercise to how you actually feel. People who stick with fitness long-term do it because it feels good mentally — this tracker captures that connection.

- 5 face icons in a row: Terrible 😫, Bad 😔, Okay 😐, Good 😊, Amazing 🤩
- Tap to select — selected one scales up and gets colored
- Optional journal note (up to 280 characters) — adds +5 bonus XP
- One entry per day — simple and quick
- Over time, your mood chart reveals the pattern: workout days = better mood. That pattern becomes your personal motivation to keep going

### Sleep Logger
- Set bedtime and wake time using time pickers
- Duration auto-calculated and displayed (e.g., "7.5h")
- Shows whether you met your sleep goal (green if yes, amber if no)
- Rate sleep quality: 1-5 stars
- One entry per day

---

## Gamification

### XP System
Every action earns XP. Workouts earn the most — real effort should always come out ahead.

**Workouts (the biggest XP earner):**
- Base: +30 XP just for showing up
- Duration: +1 XP per minute
- Intensity: Light +0, Moderate +20, Intense +40
- Cap: 200 XP per single workout (prevents unrealistic entries)
- Multiple workouts per day all earn XP independently — morning yoga + evening run both count in full

| Workout example | XP earned |
|---|---|
| 15-min light meditation | 45 XP |
| 30-min moderate yoga | 80 XP |
| 45-min intense run | 115 XP |
| 60-min intense gym | 130 XP |
| 90-min intense session | 160 XP |
| 120-min intense workout | 190 XP |

**Meals:**
- Log a meal: +10 XP (+5 if marked clean)
- All 4 meals logged in a day: +20 bonus
- Max meal XP per day: 80 XP

**Other tracking:**
- Water: +5 XP per bottle logged + a bonus +10 XP when you hit your daily goal (so at default 4-bottle goal: 4×5 + 10 = 30 XP total)
- Log weight: +10 XP
- Log mood: +10 XP (+5 if you add a journal note)
- Log sleep: +15 XP (+10 if you met your sleep goal)

**Gamification:**
- Log all 5 daily trackers in one day: +50 XP bonus (workout + at least 1 meal + water + mood + sleep)
- Daily streak bonus: +10 × streak day (capped at +200/day)
- Streak milestone bonuses: +50 to +1000 at key days (7, 14, 30, 60, 90, 180, 365)
- Streak recovery cost: −100 XP to restore a broken streak (24-hour window)
- Weekly streak bonus: +50 × weekly streak (capped at +300/week)
- Earn a badge: +25 to +300 XP depending on tier
- Complete a challenge: +100 to +500 XP (set by creator)

**Social actions earn zero XP — intentionally.** Nudges and reactions should be genuine, not XP farming. You nudge a friend because you want them to show up, not because you need 5 XP. Badges (Cheerleader, Motivator) already reward social behavior over time.

**Why this balance matters:** A single intense 45-min run (115 XP) earns more than logging all 4 clean meals (80 XP). Streak bonuses are meaningful but capped at +200/day — they never overpower actual fitness effort. Someone who exercises hard should always be ahead of someone coasting on a long streak.

### Personal Bests
When you hit a new personal record, the app celebrates it. Seeing tangible proof that you're improving is the most powerful form of self-motivation.

The app auto-detects and celebrates (only after enough history to make it meaningful — PBs don't trigger in your first week):
- **Longest workout** — "New record! Your longest workout ever: 75 minutes"
- **Best week** — "Your best week! 6 workouts this week (previous best: 5)"
- **Longest streak** — celebrated through flame upgrades, but also a simple "New all-time streak record: 45 days!"
- **Most XP in a week** — "Your highest XP week ever: 3,200 XP"
- **Clean eating record** — "12 consecutive days of all-clean logging — a new personal best!"

These post to the activity feed so friends can react. Personal bests are about competing with your past self — the most sustainable form of motivation.

### Level System (20 Levels)

| Level | XP Needed | Title |
|---|---|---|
| 1 | 0 | Couch Potato |
| 2 | 500 | Getting Started |
| 3 | 1,200 | Morning Walker |
| 4 | 2,500 | Habit Builder |
| 5 | 4,500 | Weekend Warrior |
| 6 | 7,500 | Steady Grinder |
| 7 | 11,500 | Consistency King |
| 8 | 17,000 | Iron Will |
| 9 | 24,000 | Beast Mode |
| 10 | 33,000 | Discipline Demon |
| 11 | 44,000 | Zen Master |
| 12 | 58,000 | Titan |
| 13 | 75,000 | Warrior Sage |
| 14 | 95,000 | Elite |
| 15 | 130,000 | Unstoppable |
| 16 | 170,000 | Mythic |
| 17 | 220,000 | Ascendant |
| 18 | 310,000 | Demigod |
| 19 | 420,000 | Legend |
| 20 | 550,000 | Immortal |

A perfect day of logging earns roughly 335–525 XP (depending on streak length and whether you log weight that day). Level 10 takes about 2.5 months. Level 20 is a multi-year journey.

When you level up, everyone sees it in the activity feed.

---

## Streaks

Streaks are the heartbeat of the app. Every other feature feeds into keeping your streak alive.

### Daily Streak

Your daily streak counts consecutive days of commitment — including planned rest.

**How it works:**
- Log anything (workout, meal, water, weight, mood, or sleep) and your streak goes up
- You get **2 rest days per week** (Monday to Sunday). Skip a day with rest days left → streak still goes up. Rest is part of the plan, not a gap in it
- Rest days refill every Monday
- Miss a day with no rest days left → streak resets to 0

**Streak fire levels — your flame grows as your streak does:**

| Streak | Flame | Feels like |
|---|---|---|
| Day 1–6 | 🔥 Small orange flame | Getting started |
| Day 7–13 | 🔥🔥 Medium flame | Building momentum |
| Day 14–29 | 🔥🔥🔥 Large flame | Now it hurts to lose |
| Day 30–89 | 💙 Blue flame | Rare territory |
| Day 90+ | 💜 Purple flame | Legendary |

The flame icon on your dashboard and profile changes at each level. Everyone in the feed can see your flame — a purple flame is instant respect.

**Streak encouragement — gentle nudge, not guilt:**
- When your rest days are used up and you haven't logged today, the dashboard shows a warm nudge: "Keep it going! Log something today to extend your 23-day streak 🔥"
- Friends can see the "needs a nudge" status on your profile, encouraging them to reach out
- Important: the app never shames you for missing. No "you failed" messages, no guilt trips. Shame makes people quit, not try harder

**Streak recovery — one chance to come back:**
- If your streak breaks, you get a **24-hour grace window** to recover it
- Recovery costs XP: 100 XP to restore a broken streak
- Your streak number is fully restored, but the recovery counts as using a "life" — you can only recover once per streak break
- After 24 hours with no recovery, the streak is gone for good
- This prevents the "I lost my 30-day streak, I'm done with this app" spiral
- **Does not apply to admin holds** — if your streak broke while your account was on hold, it resets to 0 with no recovery option

**Streak milestones — celebrated in the moment:**
At key streak days, you get a special animation + bonus XP on top of your regular streak XP:

| Milestone | Bonus XP | Celebration |
|---|---|---|
| 7 days | +50 | "One week down!" burst animation |
| 14 days | +75 | "Two weeks strong!" |
| 30 days | +150 | "One month! 💙" + flame upgrades to blue |
| 60 days | +200 | "Two months of iron will!" |
| 90 days | +300 | "Quarter year! 💜" + flame upgrades to purple |
| 180 days | +500 | "Half a year. Legendary." |
| 365 days | +1000 | "One full year. Immortal." |

These stack with the regular daily streak XP bonus.

**Daily streak XP:** Your streak number × 10, capped at +200 per day. Awarded at midnight.

**Streak showdown on dashboard:**
Below your streak counter, a small line shows: "Closest rival: Alex at 21 days" — just enough social pressure to keep you going without opening the leaderboard. If you hold the longest streak, it flips: "Jordan is 5 days behind you."

### Weekly Streak

A softer, more forgiving streak for people who can't log every day but still show up consistently.

- Log on **3 or more days** in a week (Monday to Sunday) → weekly streak goes up
- Less than 3 days → weekly streak resets to 0
- No rest days — 3 days out of 7 is already generous

**Weekly streak XP:** Your weekly streak number × 50, capped at +300 per week. Awarded Monday midnight.

---

## Badges & Achievements

Badges are permanent trophies on your profile. They're organized in tiers — early ones are quick wins to get you hooked, later ones take real commitment.

**Badge gallery:** Earned badges show in full color with the date you earned them. In-progress badges show your progress bar. Some badges are **hidden** — they show as "???" until you earn them, adding a discovery element.

Your top 3 badges are pinned on your profile for everyone to see.

### Starter badges (earn in your first 1-2 weeks)
Quick wins to get you hooked. These should all unlock within days of starting.

- **First Steps** — Log your first workout (+25 XP)
- **Full Plate** — Log all 4 meals in one day (+25 XP)
- **Hydrated** — Hit your water goal for the first time (+25 XP)
- **Check-in** — Log your mood for 3 days (+25 XP)

### Effort badges (earn in 1-3 months)
These require showing up consistently. The core of the badge collection.

- **Fifty Strong** — Log 50 total workouts (+75 XP)
- **Variety Pack** — Log 5 different workout types (+50 XP)
- **Clean Streak** — 7 consecutive days where every meal you logged was marked clean (+50 XP)
- **Hydration Hero** — Hit water goal on 14 different days (+75 XP)
- **Sleep Scientist** — Log sleep for 21 days total (+50 XP)
- **Early Bird** — Log before 7 AM on 10 different days (+75 XP)
- **Perfect Day** — Log all 5 daily trackers in a single day (+100 XP)

### Social badges (ongoing)
Scaled for a small friend group, not thousands of users.

- **Cheerleader** — Send 30 reactions on friends' activities (+50 XP)
- **Motivator** — Send 10 nudges (+75 XP)
- **Challenge Finisher** — Complete 3 group challenges (+100 XP)

### Rare badges (3-12 months)
You have to really earn these. Seeing someone with a rare badge hits different.

- **200 Club** — Log 200 total workouts (+150 XP)
- **All-Rounder** — Log all 9 workout types at least once (+100 XP)
- **Clean Machine** — 30 consecutive days where every meal you logged was marked clean (+150 XP)
- **Perfect Week** — Log all 5 daily trackers every single day for 7 straight days (+200 XP)
- **Comeback Kid** — 🔒 Hidden. Use streak recovery after losing a streak, then rebuild to 14+ days (+100 XP)

### Legendary badges (6+ months)
The flex. If someone has one of these, they've put in real work.

- **500 Club** — Log 500 total workouts (+300 XP)
- **XP Hoarder** — Earn 50,000 total XP (+200 XP)
- **Night & Day** — 🔒 Hidden. Earn both "Early Bird" and log after 10 PM on 10 different days (+200 XP)

### Group badges (earned by the whole squad)
These aren't individual — EVERY active member in the group earns these simultaneously when the condition is met. Users on hold are excluded from group badge calculations. They're rare, hard to coordinate, and the most prestigious badges in the app.

- **Full House** — every active member in the group logged today. All green circles in Today's Squad. (+50 XP to everyone)
- **Squad Streak** — every active member holds a 7+ day streak at the same time (+100 XP to everyone)
- **Team Effort** — complete 3 team challenges where every active member hit the target (100% tier) (+150 XP to everyone)

---

## Social Features

### Today's Squad (on dashboard)
The single most important social feature. A row of avatars showing every active member and whether they've logged today. Users on hold are hidden — a permanent unresolvable icon is demoralizing, not motivating.

- Shows active members as small avatar circles on the dashboard
- Logged today → green ring around avatar + checkmark. Not logged → gray ring, faded
- Example: "Alex ✅ Priya ✅ Sam ✅ Jordan ❌"
- Tap someone who hasn't logged → sends them an instant nudge (one tap, no message writing)
- Tap someone who has logged → opens their profile (where you can see their recent activity and react)
- This creates organic peer pressure just by existing. Nobody wants to be the gray circle

### Activity Feed
A timeline of things worth celebrating — not every single tap in the app.

**What shows up in the feed:**
- Workouts logged (type, duration, intensity)
- Personal bests ("Alex just set a new record: 6 workouts this week!")
- Badges earned
- Streak milestones (flame level upgrades, milestone days)
- Level ups
- Challenge completions
- Weekly recaps
- Streak recovery moments ("Alex recovered a 23-day streak!")

**What does NOT clutter the feed:**
- Individual meals, water updates, weight logs, mood entries, sleep logs — these are private tracking, not social content

**Feed item format:** Avatar + name + what they did + XP earned + time ago

**Reactions** — below each item, 4 reaction buttons: 🔥 Fire, 👏 Clap, 💪 Flex, ❤️ Heart. Tap to react, tap again to remove. Count shown next to each.

**Comments** — tap a feed item to open it and leave a short comment (one line, 140 chars). "Great pace!" or "How was the trail?" — keeps things conversational without building a full chat system.

Feed updates in real time — new items appear without refreshing.

### Nudge
Quick, one-tap reminders. No message writing — it should be faster than sending a text.

- **From "Today's Squad"** — tap a gray (not-yet-logged) avatar on the dashboard → nudge sent instantly
- **From profiles** — nudge button on anyone's profile
- **Pre-set rotating messages** — the app picks one randomly: "Get moving!", "Your streak is waiting!", "Your turn!", "The leaderboard misses you!", "Rest day or forgot?"
- Nudge shows on their dashboard as a notification banner
- You can only nudge the same person once per day (no spam)

### Weekly Recap
Auto-generated every Sunday — a clean visual card, not a data dump.

**The card shows 5 headline numbers:**
- Total XP earned this week
- Workouts logged
- Current streak + flame level
- Leaderboard rank change (↑3 / ↓1 / →)
- Clean meal percentage

**Posted to the activity feed** so friends can see and react.

**Shareable** — tap to export as an image you can send to WhatsApp, Instagram stories, etc.

---

## Leaderboard

Two views — weekly is the main competition you check daily, all-time is the legacy board.

### This Week (primary view)
Resets every Monday. This is where the action is.

**Each row shows:**
- Rank number (1–7)
- Movement arrow since last week: ↑2 (green), ↓1 (red), → (gray), 🆕 (first week)
- Avatar with streak flame color
- Username
- XP earned this week
- Top 3 get: 👑 Gold, 🥈 Silver, 🥉 Bronze

**XP gap line** — below your own row, small text showing the chase: "400 XP behind Alex" or "Leading by 200 XP over Priya". Gives you a concrete target instead of just a rank number.

**Category spotlights** — below the main ranking, 4 small highlight cards showing who's leading in different areas this week:

- 🏋️ **Most workouts**: "Alex (7 workouts)"
- 🔥 **Longest active streak**: "Priya (34 days 💙)"
- 📈 **Biggest climber**: "Jordan (↑3 this week)"
- 🥗 **Cleanest eater**: "Sam (100% clean)"

These rotate based on what's interesting that week. They give everyone a chance to be recognized even if they're not #1 overall. The person who's 5th in XP might still hold the longest streak in the group.

**Last week's champion** — a small banner at the top: "Last week's #1: Alex 👑 (4,200 XP)". Creates a record people want their name on.

### All-Time (legacy board)
The long game. Check it occasionally to see the bigger picture.

- Ranked by total XP
- Shows: rank, avatar, username, title, total XP, longest streak ever, badges earned count
- Movement is slow here — that's the point. It rewards months of showing up
- No category spotlights needed — the weekly board handles short-term recognition

---

## Group Challenges

The leaderboard tracks the weekly grind. Challenges are different — they push the group to do something specific, with a deadline and stakes.

### Who can create
Anyone — not just admins. "Hey let's do a clean eating week" shouldn't require admin permission. Admins can delete or end challenges if needed.

### Three modes

**Competitive** — everyone for themselves, one winner.
- Everyone who joins competes on the same metric
- Winner gets the full XP reward + a "🏆 Champion" tag on their profile that stays until the next competitive challenge ends
- Everyone else who participated gets 25% of the reward (participation XP)
- Requires opt-in — tap "Join" to enter

**Team** — the whole group succeeds together or falls short together.
- Auto-joins every active member in the group (held users are excluded). No opt-out — that's the point
- Each member has the same individual target to hit
- Graduated rewards based on how many members come through:

| Members who hit target | Reward |
|---|---|
| 100% (everyone) | Full XP reward |
| 70%+ | 75% of reward |
| 50%+ | 50% of reward |
| Below 50% | No reward |

- Progress bar on the challenge card: "4/5 active members on track"
- Members who haven't hit their target yet show as "behind" — creating natural nudges
- Nobody is singled out publicly as "the person who failed" — but the group pressure is real

**Head-to-head** — challenge one specific friend.
- Go to someone's profile → "Challenge them"
- Pick a metric and duration
- Both players see a split-screen progress view: your count vs theirs
- Winner gets the XP reward, loser gets 25%
- Shows in the activity feed: "Alex challenged Jordan: most workouts this week"

### Challenge templates
Pre-built themes so creating a challenge takes 10 seconds, not 2 minutes of configuration. Tap a template, pick a duration, set the XP reward, done.

| Template | What it tracks | Good for |
|---|---|---|
| **Workout warrior** | Log X workouts in the challenge period | General fitness push |
| **Clean eating week** | All meals logged as clean every day | Nutrition reset |
| **Morning crew** | Log any tracker before 8 AM each day | Building a morning routine |
| **Hydration nation** | Hit water goal every day | Consistency habit |
| **Sleep challenge** | Log 7+ hours of sleep every day | Recovery focus |
| **XP race** | Most XP earned in the period | All-around effort |
| **Custom** | Free-text goal, honor system | Anything weird your group comes up with |

Custom challenges (e.g., "do 100 pushups every day") can't be auto-verified — participants self-report completion. Trust your friends.

### Duration presets
- **Weekend sprint** — Friday to Sunday (3 days). Quick, intense.
- **One week** — Monday to Sunday. The standard.
- **Two weeks** — for harder goals.
- **Custom** — set specific start and end dates.

### What a challenge looks like
- **On the dashboard**: active challenges show as a compact card with: name, time remaining countdown, your progress vs target
- **Tap to expand**: full detail view with all participants, everyone's progress, mini leaderboard (competitive) or group progress bar (team), the XP reward
- **In the feed**: challenge created, joined, completed, and winner events all post to the activity feed
- **When it ends**: results animation, XP awarded, champion tag assigned (competitive), results card posted to feed

### Challenge history
Completed challenges don't disappear — they live in a "Past challenges" section.
- Shows: challenge name, type, winner or group result, date, participants
- Your personal record: challenges completed, competitive/head-to-head win rate
- Creates a legacy: "Alex has won 4 out of the last 6 competitive challenges"

---

## Profile

### Your own profile
- Avatar (initials circle or uploaded image), display name, username
- Level title displayed prominently (e.g., "Discipline Demon") with level number as a subtle badge
- Streak flame icon — color reflects your streak tier. If rest days are used up and you haven't logged today, a subtle "needs a nudge" indicator appears
- 🏆 **Champion tag** if you're the current competitive challenge winner
- XP progress bar to next level
- **Member since** — "Joined March 2026"
- **Top 3 pinned badges** — your best badges displayed prominently. Tap to change which ones you showcase
- **Stats grid** — 6 numbers with group context:

| Stat | Example | Context |
|---|---|---|
| Total workouts | 147 | #2 in group |
| Daily streak | 34 🔥💙 | Longest active |
| Weekly streak | 8 | #1 in group |
| Badges earned | 12/25 | 48% complete |
| Challenges completed | 4/6 | 67% completion |
| Total XP | 28,400 | #3 all-time |

- Links to: Leaderboard, Achievements, Challenges, Admin Panel (admin users only)
- Settings gear icon

### Someone else's profile
Same visual layout but with action buttons instead of settings:
- **Nudge** — one-tap reminder to log today
- **Challenge** — start a head-to-head challenge with them
- **Recent activity** — their last 3 feed items, so you can see what they've been up to and react

---

## Charts & Analytics

Summary-first. One screen shows your whole picture. Tap into detail only when you want it.

### Weekly summary (default view)
A compact dashboard showing all trackers at a glance for the selected period. This is what 90% of users need — no tab-switching, no chart-hunting.

| Tracker | What you see | Context |
|---|---|---|
| Workouts | Count + type icons (e.g., "5 workouts: 🏃🏃🏋️🧘🚴") | vs last week: ↑2 |
| Meals | Clean meal % as a colored bar (green/amber/red) | e.g., "78% clean" |
| Water | Days goal was hit out of 7 (e.g., "5/7 days") | vs last week |
| Weight | Current weight + trend arrow + delta (e.g., "72.3 kg ↓0.4") | mini sparkline |
| Mood | Average score + emoji (e.g., "3.8 😊") | vs last week |
| Sleep | Avg duration + avg quality stars (e.g., "7.2h ★★★★") | vs last week |
| XP | Total earned this period + rank (e.g., "2,340 XP · #2") | vs last week |

**Date range picker:** 1 Week (default), 1 Month, 3 Months

**Tap any card → expands into a full chart** for that tracker. Most people won't — and that's fine. The summary tells the story.

### Detailed charts (tap to drill down)

| Tracker | Chart type | What it shows |
|---|---|---|
| Workouts | Bar chart | Workouts per day, color-coded by type. The one chart worth studying. |
| Meals | Stacked bar | Clean vs junk per day over the period |
| Water | Simple bar | Bottles per day with goal line |
| Weight | Line chart | Weight over time with trend line. Best viewed at 1–3 month range. |
| Mood | Colored dots | One dot per day, colored by mood level (red→yellow→green). Workout days marked with a small 🏋️ below the dot — makes the exercise-mood connection visible at a glance. |
| Sleep | Bar + line | Duration bars with quality line overlay |
| XP | Bar + line | Daily XP bars with cumulative total line |

---

## Admin Panel (Admin Users Only)

The admin is the friend who set up the app — not a platform moderator. Keep it simple.

### Group management
- **Search bar** at the top — search by username to quickly find a member
- **Members list**: everyone in the group with their title, streak flame, last active date, and status (active / on hold)
- **Hold / activate user**: put a user on hold or reactivate them. On hold = read-only mode (see below)
- **Delete user**: permanently removes a user and wipes ALL their data — workouts, meals, streaks, XP, badges, challenge history, feed items, everything. Requires admin PIN confirmation. The user disappears from leaderboards, the feed, and Today's Squad. This cannot be undone
- **Auto-hold new users**: a toggle. When ON, every new signup is automatically placed on hold until the admin manually activates them. Useful if you're collecting payment before granting access
- **Lock registration**: a toggle that completely blocks new signups. Unlock anytime if you want to add someone later
- **Promote/demote admin**: make someone else an admin or remove admin access. Multiple admins allowed. The last remaining admin cannot demote or delete themselves — promote someone else first

### What "on hold" means for the user
A held user can still open the app and see everything — it's read-only, not a ban.

**Can do:** log in, view the feed, browse the leaderboard, see profiles, view charts, read challenge progress

**Cannot do:** log workouts/meals/water/weight/mood/sleep, react to feed items, send nudges, join or create challenges, earn XP

**Streak behavior:** normal streak rules keep running. Being on hold just means you can't log — so rest days get consumed, then the streak breaks naturally. No special treatment, no instant reset. Same outcome as someone who stopped opening the app. When reactivated, if the streak has broken, it starts from 0 — no recovery option for holds

**What they see:** a persistent banner at the top of every screen: "Your account is on hold. Contact [admin name] to reactivate." All logging tiles and action buttons are grayed out and disabled

### Practical tools
- **Reset PIN**: if a friend forgets their PIN, admin can reset it and give them a new one
- **Manage challenges**: delete or end challenges created by anyone (e.g., if someone creates a joke challenge)
- **Manual XP adjustment**: add or remove XP from a user if something went wrong (workout didn't count, bug, etc.). Requires a reason note for transparency

### Group health
Instead of generic stats, show what actually matters:
- **Inactive alerts**: who hasn't logged in 3+ days (so you can nudge them personally, outside the app)
- **Streak check**: who hasn't logged today and has no rest days left (might need a personal nudge)
- **This week's engagement**: simple bar showing how many days each member has logged this week

---

## Settings

Grouped into sections so it's scannable, not a flat list.

### Profile
- **Display name** — change how your name appears to others
- **Avatar** — upload a photo or pick from initials. Shows on your profile, feed, leaderboard, and Today's Squad
- **Pinned badges** — choose which 3 badges to showcase on your profile

### Daily goals
- **Water goal** — slider from 2 to 8 bottles per day (default 4 = 2 liters)
- **Sleep goal** — slider from 5 to 12 hours (default 7)

### Units
- **Weight** — kg or lbs
- **Distance** — km or miles

### Notifications
- **Nudge alerts** — on/off (when someone nudges you)
- **Streak reminders** — on/off (gentle nudge when your streak needs attention)
- **Challenge updates** — on/off (when a challenge starts, ends, or you're falling behind)

### Security
- **Change PIN** — requires entering current PIN first
- **Timezone** — auto-detected, but overridable. Affects when your streak resets at midnight

### App
- **Theme** — Light / Dark / System default
- **Install app** — add to home screen (PWA). Shows only if not already installed
- **Logout** — signs you out, returns to login screen
- **Delete my account** — permanently deletes your account and all your data (workouts, meals, streaks, XP, badges — everything). Requires PIN confirmation. You'll be removed from leaderboards, challenges, and the activity feed. This cannot be undone

---

## Navigation

Bottom tab bar with 5 tabs:
1. **Home** — dashboard with quick-log tiles
2. **Feed** — activity feed with reactions and comments
3. **Leaderboard** — weekly rankings, category spotlights, all-time board
4. **Charts** — analytics and weekly summary
5. **Profile** — your stats, badges, settings

The leaderboard earns a primary tab spot because it's checked daily and drives both individual and group motivation.

Achievements, Challenges, Admin Panel, and Settings are accessible from the Profile screen.

All daily trackers (Workout, Meal, Water, Mood, Sleep) open as bottom sheets that slide up from the dashboard — you don't leave the home screen to log. Weight is accessible from its own tile or from the Charts screen.

---

## How a Typical Day Looks

**Morning:**
1. Open FitCrew → see your dashboard with greeting, streak flame, and Today's Squad
2. Notice Jordan and Mike are gray (haven't logged yet) — you're one of the first today
3. Log your mood → "Good 😊" + quick journal note → +15 XP
4. Log last night's sleep → 7.5 hours, 4 stars → +25 XP
5. Open meals → tap your "Oats with banana" favorite chip → breakfast auto-fills as clean with description → +15 XP

**Midday:**
6. Log a 45-min intense run → +115 XP → this posts to the feed
7. Check the feed → Alex reacted 🔥 to your run → Priya logged a gym session → you clap 👏
8. Nudge Jordan (still gray on Today's Squad) → one tap → done

**Afternoon/Evening:**
9. Tap lunch, dinner, snack to log them (3 taps, all clean by default) → +45 XP → all 4 meals logged → +20 bonus
10. Tap "+" for water a few times → hit 4-bottle goal → +30 XP
11. Daily completion ring hits 5/5 → all daily trackers logged → +50 XP bonus
12. Log your weight (it's been a few days since last time) → +10 XP

**Quick check before bed:**
13. Check the leaderboard → you moved up 1 spot this week → 200 XP behind Alex for #1
14. Notice the team challenge: "4/5 on track for Clean Eating Week" — Mike is behind, you nudge him
15. Today's Squad: all green → Full House group badge is one day closer

**Midnight:** Streak goes up (day 35 💙), streak XP earned, rest days refill if it's Monday.

**Your day total: ~335–525 XP (depending on streak length). But more importantly: your friends saw you show up, you saw them show up, and the group moved forward together.**
