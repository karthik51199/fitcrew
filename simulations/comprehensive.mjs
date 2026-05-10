// FitCrew Comprehensive Simulation — 10 Users × 17 Days
// Implements full streak engine (processUserCatchup + recoverStreak) in JS
// mirroring the SQL from 003_streaks_badges.sql / 004_social.sql.
// Specifically verifies the streak_broken_at fix prevents tunnel attacks.

import {
  calcWorkoutXP, calcMealXP, calcWaterXP, calcWeightXP, calcMoodXP, calcSleepXP,
  WORKOUT_XP, MEAL_XP, WATER_XP, COMPLETION_XP, STREAK_XP, RECOVERY_COST,
  LEVELS, STREAK_MILESTONES,
  createHarness,
} from './shared.mjs'

const harness = createHarness()

// ===== DATE UTILITIES =====
// Day 0 = Sun 2026-04-12 (account creation)
// Day 1 = Mon 2026-04-13 ... Day 17 = Wed 2026-04-29

function dayToDate(n) {
  return new Date(Date.UTC(2026, 3, 12 + n)).toISOString().slice(0, 10)
}

function dateToDay(dateStr) {
  const d = new Date(dateStr + 'T00:00:00Z')
  return Math.round((d - new Date(Date.UTC(2026, 3, 12))) / 86400000)
}

function dow(dateStr) {
  return new Date(dateStr + 'T12:00:00Z').getUTCDay()
}

function nextDay(dateStr) {
  const d = new Date(dateStr + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

function addDays(dateStr, n) {
  const d = new Date(dateStr + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

function midnightIST(dateStr) {
  return new Date(dateStr + 'T00:00:00+05:30').getTime()
}

function tenAmIST(dateStr) {
  return new Date(dateStr + 'T10:00:00+05:30').getTime()
}

function dayLabel(dateStr) {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  return `${days[dow(dateStr)]} ${dateStr}`
}

// ===== 20-LEVEL SYSTEM (from shared.mjs, matches spec + SQL) =====
function computeLevel(xp) {
  let lvl = 1
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (xp >= LEVELS[i].xp) { lvl = LEVELS[i].level; break }
  }
  return lvl
}

// ===== PROFILE STATE =====
function createProfile(name) {
  return {
    name,
    daily_streak: 0,
    weekly_streak: 0,
    longest_streak: 0,
    rest_days_remaining: 2,
    streak_processed_through: dayToDate(-1), // initialized by handle_new_user
    streak_broken_at: null,                  // timestamp (ms) or null
    streak_just_recovered: false,
    last_weekly_reset_date: null,            // date string or null
    total_xp: 0,
    level: 1,
  }
}

function awardXP(profile, amount, desc) {
  profile.total_xp = Math.max(profile.total_xp + amount, 0)
  profile.level = computeLevel(profile.total_xp)
}

// ===== STREAK ENGINE (mirrors SQL) =====

function processUserCatchup(profile, logs, todayStr, nowTs, events) {
  // Pre-check: recovery window expiry
  if (profile.streak_broken_at !== null) {
    if (nowTs - profile.streak_broken_at > 24 * 3600 * 1000) {
      profile.daily_streak = 0
      profile.streak_broken_at = null
      events.push(`  expired break → streak reset to 0`)
    } else {
      events.push(`  awaiting recovery (broken_at within 24h)`)
      return { status: 'awaiting_recovery' }
    }
  }

  let checkDate = nextDay(profile.streak_processed_through)

  while (checkDate < todayStr) {
    const d = dow(checkDate)
    const dayLogged = !!logs[checkDate]

    // Monday reset (DOW 1 = Monday)
    if (d === 1 && (profile.last_weekly_reset_date === null || profile.last_weekly_reset_date < checkDate)) {
      const prevMonday = addDays(checkDate, -7)
      const prevSunday = addDays(checkDate, -1)
      let weekLoggedDays = 0
      let countD = prevMonday
      while (countD <= prevSunday) {
        if (logs[countD]) weekLoggedDays++
        countD = nextDay(countD)
      }

      if (weekLoggedDays >= 3) {
        profile.weekly_streak++
        const weeklyXP = Math.min(profile.weekly_streak * STREAK_XP.weekly_multiplier, STREAK_XP.weekly_cap)
        awardXP(profile, weeklyXP, 'weekly')
        events.push(`  ${checkDate} Mon reset: ${weekLoggedDays} days logged → weekly ${profile.weekly_streak} (+${weeklyXP} XP)`)
      } else {
        profile.weekly_streak = 0
        events.push(`  ${checkDate} Mon reset: ${weekLoggedDays} days logged → weekly reset to 0`)
      }
      profile.rest_days_remaining = 2
      profile.last_weekly_reset_date = checkDate
    }

    // Process the day
    if (dayLogged) {
      profile.daily_streak++
      const streakXP = Math.min(profile.daily_streak * STREAK_XP.daily_multiplier, STREAK_XP.daily_cap)
      awardXP(profile, streakXP, 'streak')
      events.push(`  ${checkDate} logged → streak ${profile.daily_streak} (+${streakXP})`)

    } else if (profile.rest_days_remaining > 0 && profile.daily_streak > 0) {
      profile.rest_days_remaining--
      profile.daily_streak++
      const streakXP = Math.min(profile.daily_streak * STREAK_XP.daily_multiplier, STREAK_XP.daily_cap)
      awardXP(profile, streakXP, 'streak')
      events.push(`  ${checkDate} rest day → streak ${profile.daily_streak} (rest=${profile.rest_days_remaining}) (+${streakXP})`)

    } else {
      if (profile.streak_just_recovered) {
        profile.streak_just_recovered = false
        events.push(`  ${checkDate} gap absorbed by recovery flag`)
        profile.streak_processed_through = checkDate
        checkDate = nextDay(checkDate)
        continue
      } else if (profile.daily_streak > 0) {
        profile.streak_broken_at = midnightIST(nextDay(checkDate))
        profile.streak_processed_through = checkDate
        const brokenAtDate = nextDay(checkDate)
        events.push(`  ${checkDate} ★ STREAK BROKEN at ${profile.daily_streak}! broken_at=${brokenAtDate} 00:00 IST`)
        return { status: 'streak_broken', break_date: checkDate }
      } else {
        profile.streak_processed_through = checkDate
        checkDate = nextDay(checkDate)
        continue
      }
    }

    // Update longest
    if (profile.daily_streak > profile.longest_streak) {
      profile.longest_streak = profile.daily_streak
    }

    // Milestones
    if (STREAK_MILESTONES[profile.daily_streak]) {
      const mxp = STREAK_MILESTONES[profile.daily_streak]
      awardXP(profile, mxp, 'milestone')
      events.push(`  ★ ${profile.daily_streak}-DAY MILESTONE (+${mxp} XP)`)
    }

    profile.streak_processed_through = checkDate
    checkDate = nextDay(checkDate)
  }

  if (profile.streak_just_recovered) {
    profile.streak_just_recovered = false
  }

  return { status: 'ok' }
}

function recoverStreak(profile, logs, todayStr, nowTs, events) {
  if (profile.streak_broken_at === null) throw new Error('No broken streak')
  if (nowTs - profile.streak_broken_at >= 24 * 3600 * 1000) {
    events.push(`  ✗ Recovery FAILED: window expired`)
    return { status: 'recovery_failed' }
  }
  if (profile.total_xp < RECOVERY_COST) {
    events.push(`  ✗ Recovery FAILED: need ${RECOVERY_COST} XP, have ${profile.total_xp}`)
    return { status: 'recovery_failed' }
  }

  awardXP(profile, -RECOVERY_COST, 'recovery')
  profile.streak_broken_at = null
  profile.streak_just_recovered = true
  events.push(`  ✓ RECOVERED! -${RECOVERY_COST} XP (total now ${profile.total_xp}), streak preserved at ${profile.daily_streak}`)

  return processUserCatchup(profile, logs, todayStr, nowTs, events)
}

// ===== TRACKER XP =====
function logTrackers(profile, logs, dateStr, trackers) {
  logs[dateStr] = true
  let totalXP = 0
  const tracked = { workout: false, meal: false, water: false, mood: false, sleep: false }

  if (trackers.workout) {
    for (const w of trackers.workout) {
      totalXP += calcWorkoutXP(w)
    }
    tracked.workout = true
  }

  if (trackers.meals) {
    let mealXP = 0
    for (const clean of trackers.meals) {
      mealXP += calcMealXP(clean)
    }
    if (trackers.meals.length >= 4) mealXP += MEAL_XP.all_four_bonus
    mealXP = Math.min(mealXP, MEAL_XP.cap)
    totalXP += mealXP
    tracked.meal = true
  }

  if (trackers.water) {
    totalXP += calcWaterXP(trackers.water.bottles, trackers.water.goal)
    tracked.water = true
  }

  if (trackers.weight) {
    totalXP += calcWeightXP()
  }

  if (trackers.mood) {
    totalXP += calcMoodXP(trackers.mood.journal !== false)
    tracked.mood = true
  }

  if (trackers.sleep) {
    totalXP += calcSleepXP(trackers.sleep.met_goal !== false)
    tracked.sleep = true
  }

  if (Object.values(tracked).every(Boolean)) {
    totalXP += COMPLETION_XP.all_five
  }

  awardXP(profile, totalXP, 'trackers')
  return totalXP
}

// ===== TRACKER PRESETS =====
const ALL_TRACKERS = {
  workout: [{ duration_minutes: 45, intensity: 'moderate' }],
  meals: [true, true, true, true],
  water: { bottles: 8, goal: 8 },
  weight: true,
  mood: { journal: true },
  sleep: { met_goal: true },
}

const WEIGHT_ONLY = { weight: true }

const JULES_TRACKERS = {
  workout: [
    { duration_minutes: 120, intensity: 'intense' },
    { duration_minutes: 60, intensity: 'moderate' },
    { duration_minutes: 45, intensity: 'light' },
  ],
  meals: [true, true, true, true],
  water: { bottles: 10, goal: 8 },
  weight: true,
  mood: { journal: true },
  sleep: { met_goal: true },
}

// ===== PERSONA DEFINITIONS =====
// Each persona: name, trackers, logsOn(day), opensOn(day), recoversOn (day number or null)

const personas = [
  {
    name: 'Alex',
    desc: 'All trackers daily',
    trackers: ALL_TRACKERS,
    logsOn: () => true,
    opensOn: () => true,
    recoversOn: null,
  },
  {
    name: 'Bree',
    desc: 'Weight-only daily',
    trackers: WEIGHT_ONLY,
    logsOn: () => true,
    opensOn: () => true,
    recoversOn: null,
  },
  {
    name: 'Carlos',
    desc: 'Mon-Fri only',
    trackers: ALL_TRACKERS,
    logsOn: (d) => { const dw = dow(dayToDate(d)); return dw >= 1 && dw <= 5 },
    opensOn: (d) => { const dw = dow(dayToDate(d)); return dw >= 1 && dw <= 5 },
    recoversOn: null,
  },
  {
    name: 'Diana',
    desc: 'Logs 1-3, absent 4-13, resumes 14-17 (recovery expired)',
    trackers: ALL_TRACKERS,
    logsOn: (d) => d <= 3 || d >= 14,
    opensOn: (d) => d <= 3 || d >= 14,
    recoversOn: null, // can't recover — window expired
  },
  {
    name: 'Eli',
    desc: 'Logs 1-9, misses 10-12, recovers Day 13, logs 13-17',
    trackers: ALL_TRACKERS,
    logsOn: (d) => d <= 9 || d >= 13,
    opensOn: (d) => d <= 9 || d >= 13,
    recoversOn: 13,
  },
  {
    name: 'Fran',
    desc: 'Logs 1-9, misses 10-14, opens 15 (recovery expired), logs 15-17',
    trackers: ALL_TRACKERS,
    logsOn: (d) => d <= 9 || d >= 15,
    opensOn: (d) => d <= 9 || d >= 15,
    recoversOn: null,
  },
  {
    name: 'Greg',
    desc: 'Logs 1-8, absent 9-16, opens 17 (tunnel attempt)',
    trackers: ALL_TRACKERS,
    logsOn: (d) => d <= 8,
    opensOn: (d) => d <= 8 || d === 17,
    recoversOn: 17, // will attempt but should fail
  },
  {
    name: 'Hana',
    desc: 'Logs 1-5, skips 6-9 (4 days), Monday refill saves streak, logs 10-17',
    trackers: ALL_TRACKERS,
    logsOn: (d) => d <= 5 || d >= 10,
    opensOn: (d) => d <= 5 || d >= 10,
    recoversOn: null,
  },
  {
    name: 'Ivan',
    desc: 'Never logs, opens 1/10/17',
    trackers: null,
    logsOn: () => false,
    opensOn: (d) => d === 1 || d === 10 || d === 17,
    recoversOn: null,
  },
  {
    name: 'Jules',
    desc: '3 workouts/day + all trackers (max grinder)',
    trackers: JULES_TRACKERS,
    logsOn: () => true,
    opensOn: () => true,
    recoversOn: null,
  },
]

// ===== SIMULATION =====

console.log('╔══════════════════════════════════════════════╗')
console.log('║   FITCREW COMPREHENSIVE SIMULATION           ║')
console.log('║   10 Users × 17 Days — Full Streak Engine    ║')
console.log('╚══════════════════════════════════════════════╝')

const state = personas.map(p => ({
  persona: p,
  profile: createProfile(p.name),
  logs: {},    // { dateStr: true }
  events: [],  // log of interesting events
  recoveryResult: null,
}))

for (let day = 1; day <= 17; day++) {
  const dateStr = dayToDate(day)
  const nowTs = tenAmIST(dateStr)
  console.log(`\nDay ${String(day).padStart(2)} (${dayLabel(dateStr)})`)

  for (const s of state) {
    const { persona, profile, logs, events } = s
    const dayEvents = []

    // 1. Open app → catchup
    if (persona.opensOn(day)) {
      let result = processUserCatchup(profile, logs, dateStr, nowTs, dayEvents)

      // 2. Handle break
      if (result.status === 'streak_broken') {
        const elapsed = nowTs - profile.streak_broken_at
        const elapsedHours = (elapsed / 3600000).toFixed(1)

        if (elapsed < 24 * 3600 * 1000) {
          // Within window
          if (persona.recoversOn === day) {
            dayEvents.push(`  Recovery window open (${elapsedHours}h elapsed). Attempting recovery...`)
            result = recoverStreak(profile, logs, dateStr, nowTs, dayEvents)
            s.recoveryResult = 'success'
          } else {
            dayEvents.push(`  Recovery window open (${elapsedHours}h) but user declines`)
          }
        } else {
          // Expired
          dayEvents.push(`  Recovery window EXPIRED (${elapsedHours}h elapsed)`)
          if (persona.recoversOn === day) {
            dayEvents.push(`  ✗ TUNNEL BLOCKED: cannot recover — broken_at is backdated!`)
            s.recoveryResult = 'blocked'
          } else {
            s.recoveryResult = 'expired'
          }
          // Second catchup handles expired break
          result = processUserCatchup(profile, logs, dateStr, nowTs, dayEvents)
        }
      }

      if (result.status === 'awaiting_recovery') {
        if (persona.recoversOn === day) {
          result = recoverStreak(profile, logs, dateStr, nowTs, dayEvents)
          s.recoveryResult = result.status === 'recovery_failed' ? 'failed' : 'success'
        }
      }
    }

    // 3. Log today's data
    if (persona.logsOn(day) && persona.trackers) {
      const txp = logTrackers(profile, logs, dateStr, persona.trackers)
      dayEvents.push(`  logged trackers (+${txp} XP, total ${profile.total_xp})`)
    }

    // Print events
    if (dayEvents.length > 0) {
      console.log(`  ${persona.name.padEnd(8)} │ streak=${String(profile.daily_streak).padStart(2)} rest=${profile.rest_days_remaining} weekly=${profile.weekly_streak} xp=${String(profile.total_xp).padStart(6)} lvl=${profile.level}`)
      for (const e of dayEvents) console.log(`           │${e}`)
    }

    events.push(...dayEvents.map(e => `Day ${day}: ${e}`))
  }
}

// ===== FINAL STATE =====

console.log('\n══════════════════════════════════════════════')
console.log('  FINAL STATE (after Day 17 processing)')
console.log('══════════════════════════════════════════════\n')
console.log('  Name     │ Streak │ Weekly │ Longest │ Total XP │ Level │ Description')
console.log('  ─────────┼────────┼────────┼─────────┼──────────┼───────┼─────────────')
for (const s of state) {
  const p = s.profile
  console.log(`  ${p.name.padEnd(8)} │   ${String(p.daily_streak).padStart(3)}  │   ${String(p.weekly_streak).padStart(3)}  │    ${String(p.longest_streak).padStart(3)}  │ ${String(p.total_xp).padStart(8)} │   ${String(p.level).padStart(3)} │ ${s.persona.desc}`)
}

// ===== ASSERTIONS =====

console.log('\n══════════════════════════════════════════════')
console.log('  ASSERTIONS')
console.log('══════════════════════════════════════════════\n')

const p = (name) => state.find(s => s.persona.name === name)

function check(desc, cond) {
  harness.assert(cond, desc)
  console.log(`  ${cond ? '✓' : '✗'} ${desc}`)
}

// Alex: perfect user
check('Alex streak = 16', p('Alex').profile.daily_streak === 16)
check('Alex weekly = 2', p('Alex').profile.weekly_streak === 2)
check('Alex longest = 16', p('Alex').profile.longest_streak === 16)

// Bree: weight-only still maintains streak
check('Bree streak = 16 (weight-only works!)', p('Bree').profile.daily_streak === 16)
check('Bree weekly = 2 (weight counts for weekly)', p('Bree').profile.weekly_streak === 2)
check('Bree XP < Alex XP (fewer trackers)', p('Bree').profile.total_xp < p('Alex').profile.total_xp)

// Carlos: weekend skipper — rest days cover Sat/Sun
check('Carlos streak = 16 (rest days cover weekends)', p('Carlos').profile.daily_streak === 16)
check('Carlos weekly = 2', p('Carlos').profile.weekly_streak === 2)

// Diana: long absence, expired recovery
check('Diana streak = 3 (restarted)', p('Diana').profile.daily_streak === 3)
check('Diana longest = 5 (2 rest days extended streak)', p('Diana').profile.longest_streak === 5)
check('Diana recovery was expired', p('Diana').recoveryResult === 'expired')

// Eli: successful recovery
check('Eli streak = 15 (recovery preserved)', p('Eli').profile.daily_streak === 15)
check('Eli longest = 15', p('Eli').profile.longest_streak === 15)
check('Eli recovery succeeded', p('Eli').recoveryResult === 'success')
check('Eli XP deducted for recovery', p('Eli').profile.total_xp < p('Alex').profile.total_xp)

// Fran: failed recovery (opened too late)
check('Fran streak = 2 (restarted late)', p('Fran').profile.daily_streak === 2)
check('Fran longest = 11 (2 rest + 9 logged)', p('Fran').profile.longest_streak === 11)
check('Fran recovery expired', p('Fran').recoveryResult === 'expired')

// Greg: tunnel attack blocked!
check('Greg streak = 0 (tunnel blocked!)', p('Greg').profile.daily_streak === 0)
check('Greg longest = 10 (2 rest + 8 logged)', p('Greg').profile.longest_streak === 10)
check('Greg recovery blocked by backdated broken_at', p('Greg').recoveryResult === 'blocked')

// Hana: Monday rest day refill saves streak
check('Hana streak = 16 (Monday refill saved)', p('Hana').profile.daily_streak === 16)
check('Hana longest = 16', p('Hana').profile.longest_streak === 16)
check('Hana weekly = 2', p('Hana').profile.weekly_streak === 2)

// Ivan: zero activity
check('Ivan streak = 0', p('Ivan').profile.daily_streak === 0)
check('Ivan total XP = 0', p('Ivan').profile.total_xp === 0)
check('Ivan level = 1', p('Ivan').profile.level === 1)

// Jules: max grinder
check('Jules streak = 16', p('Jules').profile.daily_streak === 16)
check('Jules XP > Alex XP (3 workouts/day)', p('Jules').profile.total_xp > p('Alex').profile.total_xp)
check('Jules level >= Alex level', p('Jules').profile.level >= p('Alex').profile.level)

// Cross-persona invariants
console.log('')
for (const s of state) {
  const pr = s.profile
  check(`${pr.name} XP >= 0`, pr.total_xp >= 0)
  check(`${pr.name} XP is finite`, isFinite(pr.total_xp))
  check(`${pr.name} streak >= 0`, pr.daily_streak >= 0)
  check(`${pr.name} longest >= streak`, pr.longest_streak >= pr.daily_streak)
  check(`${pr.name} level 1-20`, pr.level >= 1 && pr.level <= 20)
  check(`${pr.name} rest 0-2`, pr.rest_days_remaining >= 0 && pr.rest_days_remaining <= 2)
}

// ===== XP BREAKDOWN (verify totals) =====

console.log('\n══════════════════════════════════════════════')
console.log('  XP BREAKDOWN VERIFICATION')
console.log('══════════════════════════════════════════════\n')

// Verify Alex's XP breakdown
const alexTrackerXP = (calcWorkoutXP({ duration_minutes: 45, intensity: 'moderate' })
  + Math.min(15 * 4 + MEAL_XP.all_four_bonus, MEAL_XP.cap)
  + calcWaterXP(8, 8) + calcWeightXP() + calcMoodXP(true) + calcSleepXP(true) + COMPLETION_XP.all_five) * 17
const alexStreakXP = Array.from({ length: 16 }, (_, i) => Math.min((i + 1) * 10, 200)).reduce((a, b) => a + b, 0)
const alexMilestoneXP = 50 + 75  // 7-day + 14-day
const alexWeeklyXP = 50 + 100     // week 1 + week 2
const alexExpected = alexTrackerXP + alexStreakXP + alexMilestoneXP + alexWeeklyXP
console.log(`  Alex expected: ${alexTrackerXP} (tracker) + ${alexStreakXP} (streak) + ${alexMilestoneXP} (milestone) + ${alexWeeklyXP} (weekly) = ${alexExpected}`)
console.log(`  Alex actual:   ${p('Alex').profile.total_xp}`)
check('Alex XP matches calculated breakdown', p('Alex').profile.total_xp === alexExpected)

// Verify Jules's workout XP advantage
const julesWorkoutPerDay = calcWorkoutXP({ duration_minutes: 120, intensity: 'intense' })
  + calcWorkoutXP({ duration_minutes: 60, intensity: 'moderate' })
  + calcWorkoutXP({ duration_minutes: 45, intensity: 'light' })
const alexWorkoutPerDay = calcWorkoutXP({ duration_minutes: 45, intensity: 'moderate' })
console.log(`  Jules workout/day: ${julesWorkoutPerDay} vs Alex: ${alexWorkoutPerDay} (+${julesWorkoutPerDay - alexWorkoutPerDay}/day)`)

// Verify Bree's minimal XP
const breeTrackerXP = calcWeightXP() * 17
const breeExpected = breeTrackerXP + alexStreakXP + alexMilestoneXP + alexWeeklyXP // same streak progression
console.log(`  Bree expected: ${breeTrackerXP} (tracker) + ${alexStreakXP} (streak) + ${alexMilestoneXP} (milestone) + ${alexWeeklyXP} (weekly) = ${breeExpected}`)
console.log(`  Bree actual:   ${p('Bree').profile.total_xp}`)
check('Bree XP matches breakdown', p('Bree').profile.total_xp === breeExpected)

// ===== TUNNEL ATTACK DEEP VERIFICATION =====

console.log('\n══════════════════════════════════════════════')
console.log('  TUNNEL ATTACK VERIFICATION')
console.log('══════════════════════════════════════════════\n')

const greg = p('Greg')
console.log('  Greg scenario: logged Days 1-8, absent 9-16, opened Day 17')
console.log('  Catchup on Day 17 processes:')
console.log('    Day 8 (Mon): Mon reset + logged → streak 8')
console.log('    Day 9: rest day → streak 9')
console.log('    Day 10: rest day → streak 10')
console.log('    Day 11: BREAK! broken_at = Day 12 midnight IST')
console.log('')
console.log(`  broken_at timestamp: ${new Date(midnightIST(dayToDate(12))).toISOString()} (Day 12 midnight IST)`)
console.log(`  NOW() timestamp:     ${new Date(tenAmIST(dayToDate(17))).toISOString()} (Day 17 10:00 IST)`)
const gregElapsed = (tenAmIST(dayToDate(17)) - midnightIST(dayToDate(12))) / 3600000
console.log(`  Elapsed: ${gregElapsed.toFixed(1)} hours (>> 24h → EXPIRED)`)
console.log('')
console.log('  WITH FIX (broken_at = actual break date):')
console.log('    Recovery window expired 4+ days ago → recovery DENIED')
console.log('    Streak properly reset to 0. ✓')
console.log('')
console.log('  WITHOUT FIX (broken_at = NOW()):')
console.log('    broken_at would be Day 17 ~10:00 IST → window OPEN')
console.log('    User pays 100 XP → streak preserved at 10')
console.log('    Catchup continues → Day 12 gap absorbed by recovery flag')
console.log('    Day 13 → BREAK AGAIN → broken_at = NOW() again → recover again...')
console.log('    User tunnels through unlimited gaps! ✗')
console.log('')
check('Greg tunnel attack BLOCKED by fix', greg.recoveryResult === 'blocked' && greg.profile.daily_streak === 0)

// ===== RESULTS =====

harness.printResults('COMPREHENSIVE', null)
