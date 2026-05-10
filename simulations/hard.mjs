// FitCrew Simulation — EXTRA HARD
// 10 users (including adversarial Eli), 15 days.
// NaN, Infinity, -Infinity, undefined, null, negative values, huge values,
// type coercion traps, overflow, and full data integrity validation.

import {
  WORKOUT_XP, MEAL_XP, WATER_XP, COMPLETION_XP,
  calcWorkoutXP, calcMealXP, calcWaterXP, calcWeightXP, calcMoodXP, calcSleepXP,
  getLevelInfo, formatNumber, formatXP, formatHours, formatDuration,
  createHarness, runSimulation, printFinalState,
} from './shared.mjs'

const harness = createHarness()

// ===== PERSONAS =====
const ALL_MEALS = ['breakfast', 'lunch', 'dinner', 'snack']

const personas = [
  {
    name: 'Alex', profile: 'Power User', waterGoal: 8, sleepGoal: 7, streak: 0, totalXP: 0,
    shouldLog: () => true,
    getWorkouts: (day) => [{ type: 'weights', duration_minutes: 45 + day * 2, intensity: day % 3 === 0 ? 'intense' : 'moderate' }],
    getMeals: () => ALL_MEALS.map(t => ({ type: t, is_clean: Math.random() > 0.2 })),
    getWaterBottles: () => 6 + Math.floor(Math.random() * 4),
    getSleepHours: () => 6.5 + Math.random() * 2,
  },
  {
    name: 'Bree', profile: 'Consistent', waterGoal: 6, sleepGoal: 8, streak: 0, totalXP: 0,
    shouldLog: () => true,
    getWorkouts: () => [{ type: 'yoga', duration_minutes: 30, intensity: 'light' }],
    getMeals: () => ALL_MEALS.slice(0, 3).map(t => ({ type: t, is_clean: true })),
    getWaterBottles: () => 6,
    getSleepHours: () => 8,
  },
  {
    name: 'Carlos', profile: 'Weekend Warrior', waterGoal: 4, sleepGoal: 6, streak: 0, totalXP: 0,
    shouldLog: (day) => (day % 7 === 6 || day % 7 === 0) || Math.random() > 0.7,
    getWorkouts: () => [{ type: 'running', duration_minutes: 30, intensity: 'moderate' }],
    getMeals: () => ALL_MEALS.slice(0, 2 + Math.floor(Math.random() * 3)).map(t => ({ type: t, is_clean: Math.random() > 0.4 })),
    getWaterBottles: () => 2,
    getSleepHours: () => 6.5,
  },
  {
    name: 'Diana', profile: 'New User', waterGoal: 5, sleepGoal: 7.5, streak: 0, totalXP: 0,
    shouldLog: (day) => day <= 3 || Math.random() > 0.4,
    getWorkouts: () => [{ type: 'walking', duration_minutes: 20, intensity: 'light' }],
    getMeals: () => ALL_MEALS.slice(0, 2 + Math.floor(Math.random() * 3)).map(t => ({ type: t, is_clean: Math.random() > 0.5 })),
    getWaterBottles: () => 3 + Math.floor(Math.random() * 4),
    getSleepHours: () => 7 + Math.random(),
  },
  {
    // Adversarial user — deliberately sends garbage inputs
    name: 'Eli', profile: 'Edge Case King', waterGoal: 2, sleepGoal: 5, streak: 0, totalXP: 0,
    shouldLog: () => true,
    getWorkouts: (day) => {
      if (day === 1) return [{ type: 'other', duration_minutes: 0, intensity: undefined }]
      if (day === 2) return [{ type: 'running', duration_minutes: 999, intensity: 'intense' }]
      if (day === 3) return [{ type: 'yoga', duration_minutes: -5, intensity: 'light' }]
      if (day === 4) return [{ type: 'swim', duration_minutes: NaN, intensity: null }]
      if (day === 5) return [{ type: 'weights', duration_minutes: Infinity, intensity: 'intense' }]
      if (day === 6) return [{ type: undefined, duration_minutes: null, intensity: '' }]
      if (day === 7) return [{ type: 'yoga', duration_minutes: 0.5, intensity: 'moderate' }]
      if (day === 8) return [{ type: 'weights', duration_minutes: -Infinity, intensity: 'intense' }]
      return [{ type: 'cardio', duration_minutes: 30, intensity: 'moderate' }]
    },
    getMeals: (day) => {
      if (day % 5 === 0) return []
      if (day % 5 === 1) return [{ type: 'breakfast', is_clean: true }]
      if (day % 5 === 2) return [{ type: 'lunch', is_clean: null }]
      if (day % 5 === 3) return [{ type: 'dinner', is_clean: undefined }]
      return ALL_MEALS.map(t => ({ type: t, is_clean: false }))
    },
    getWaterBottles: (day) => {
      const cycle = [
        -3, 0, 100, NaN, null, undefined,
        '', false, true, '5', Infinity, -Infinity,
        0.001, -0, Number.MAX_SAFE_INTEGER, 2,
      ]
      return cycle[day - 1] ?? 2
    },
    getSleepHours: (day) => {
      const cycle = [0, -2, 24, NaN, Infinity, null, undefined, -Infinity, '', '8', false, 0.01, 100, -0, 7]
      return cycle[day - 1] ?? 7
    },
    getJournal: (day) => {
      const cycle = [true, false, null, undefined, 0, 1, '', 'yes', NaN]
      return cycle[(day - 1) % cycle.length]
    },
  },
  {
    name: 'Fran', profile: 'Ghost', waterGoal: 8, sleepGoal: 8, streak: 0, totalXP: 0,
    shouldLog: (day) => day === 1 || day === 15,
    getWorkouts: () => [{ type: 'yoga', duration_minutes: 15, intensity: 'light' }],
    getMeals: () => [{ type: 'lunch', is_clean: false }],
    getWaterBottles: () => 2,
    getSleepHours: () => 5,
  },
  {
    name: 'Greg', profile: 'Meal Focused', waterGoal: 6, sleepGoal: 7, streak: 0, totalXP: 0,
    shouldLog: (day, tracker) => tracker === 'meals' || tracker === 'water' || Math.random() > 0.6,
    getWorkouts: () => [{ type: 'other', duration_minutes: 30, intensity: 'moderate' }],
    getMeals: () => ALL_MEALS.map(t => ({ type: t, is_clean: Math.random() > 0.15 })),
    getWaterBottles: () => 6,
    getSleepHours: () => 7,
  },
  {
    name: 'Hana', profile: 'Sleep Scientist', waterGoal: 5, sleepGoal: 9, streak: 0, totalXP: 0,
    shouldLog: (day, tracker) => tracker === 'sleep' || tracker === 'mood' || Math.random() > 0.5,
    getWorkouts: () => [{ type: 'yoga', duration_minutes: 20, intensity: 'light' }],
    getMeals: () => ALL_MEALS.slice(0, 3).map(t => ({ type: t, is_clean: Math.random() > 0.3 })),
    getWaterBottles: () => 4,
    getSleepHours: () => 8 + Math.random() * 2,
  },
  {
    name: 'Ivan', profile: 'Returning User', waterGoal: 7, sleepGoal: 7, streak: 0, totalXP: 0,
    shouldLog: (day) => day >= 5,
    getWorkouts: () => [{ type: 'running', duration_minutes: 35, intensity: 'moderate' }],
    getMeals: () => ALL_MEALS.slice(0, 3).map(t => ({ type: t, is_clean: true })),
    getWaterBottles: () => 7,
    getSleepHours: () => 7.5,
  },
  {
    name: 'Jules', profile: 'Max Everything', waterGoal: 8, sleepGoal: 10, streak: 0, totalXP: 0,
    shouldLog: () => true,
    getWorkouts: () => [
      { type: 'weights', duration_minutes: 120, intensity: 'intense' },
      { type: 'cardio', duration_minutes: 60, intensity: 'moderate' },
    ],
    getMeals: () => ALL_MEALS.map(t => ({ type: t, is_clean: true })),
    getWaterBottles: () => 10,
    getSleepHours: () => 10,
  },
]

// ===== EDGE CASE TESTS — FULL ADVERSARIAL =====

function runEdgeCaseTests() {
  console.log('\n══════════════════════════════════════════')
  console.log('  EDGE CASE TESTS — EXTRA HARD')
  console.log('══════════════════════════════════════════\n')

  let passed = 0, failed = 0
  function test(name, fn) {
    try { fn(); passed++ }
    catch (e) { console.log(`  ✗ ${name}: ${e.message}`); failed++; harness.errors.push(`EDGE: ${name}: ${e.message}`) }
  }

  // --- calcWorkoutXP: adversarial ---
  test('calcWorkoutXP: zero duration', () => {
    if (calcWorkoutXP({ duration_minutes: 0, intensity: 'light' }) !== 30) throw new Error('wrong')
  })
  test('calcWorkoutXP: null duration', () => {
    if (calcWorkoutXP({ duration_minutes: null, intensity: 'moderate' }) !== 50) throw new Error('wrong')
  })
  test('calcWorkoutXP: undefined intensity', () => {
    if (calcWorkoutXP({ duration_minutes: 30, intensity: undefined }) !== 60) throw new Error('wrong')
  })
  test('calcWorkoutXP: negative duration → clamped to 0', () => {
    const xp = calcWorkoutXP({ duration_minutes: -10, intensity: 'light' })
    if (xp !== 30) throw new Error(`Expected 30 (base only), got ${xp}`)
  })
  test('calcWorkoutXP: cap at 200', () => {
    if (calcWorkoutXP({ duration_minutes: 300, intensity: 'intense' }) !== 200) throw new Error('wrong')
  })
  test('calcWorkoutXP: empty object', () => {
    if (calcWorkoutXP({}) !== 30) throw new Error('wrong')
  })
  test('calcWorkoutXP: NaN duration', () => {
    const xp = calcWorkoutXP({ duration_minutes: NaN, intensity: 'moderate' })
    if (xp !== 50) throw new Error(`Expected 50, got ${xp}`)
  })
  test('calcWorkoutXP: Infinity duration', () => {
    const xp = calcWorkoutXP({ duration_minutes: Infinity, intensity: 'intense' })
    if (xp !== 200) throw new Error(`Expected 200 (cap), got ${xp}`)
  })
  test('calcWorkoutXP: -Infinity duration → clamped to 0', () => {
    const xp = calcWorkoutXP({ duration_minutes: -Infinity, intensity: 'intense' })
    if (xp !== 70) throw new Error(`Expected 70 (base+intense), got ${xp}`)
  })
  test('calcWorkoutXP: string intensity', () => {
    const xp = calcWorkoutXP({ duration_minutes: 30, intensity: 'INTENSE' })
    if (xp !== 60) throw new Error(`Expected 60, got ${xp}`)
  })
  test('calcWorkoutXP: fractional duration', () => {
    const xp = calcWorkoutXP({ duration_minutes: 0.5, intensity: 'light' })
    if (xp !== 30.5) throw new Error(`Expected 30.5, got ${xp}`)
  })

  // --- calcMealXP: adversarial ---
  test('calcMealXP: clean', () => { if (calcMealXP(true) !== 15) throw new Error('wrong') })
  test('calcMealXP: junk', () => { if (calcMealXP(false) !== 10) throw new Error('wrong') })
  test('calcMealXP: null → falsy → junk', () => { if (calcMealXP(null) !== 10) throw new Error('wrong') })
  test('calcMealXP: undefined → junk', () => { if (calcMealXP(undefined) !== 10) throw new Error('wrong') })
  test('calcMealXP: 0 → falsy → junk', () => { if (calcMealXP(0) !== 10) throw new Error('wrong') })
  test('calcMealXP: 1 → truthy → clean', () => { if (calcMealXP(1) !== 15) throw new Error('wrong') })
  test('calcMealXP: empty string → junk', () => { if (calcMealXP('') !== 10) throw new Error('wrong') })
  test('calcMealXP: "true" string → clean', () => { if (calcMealXP('true') !== 15) throw new Error('wrong') })

  // --- calcWaterXP: adversarial ---
  test('calcWaterXP: zero bottles', () => { if (calcWaterXP(0, 8) !== 0) throw new Error('wrong') })
  test('calcWaterXP: negative bottles', () => {
    const xp = calcWaterXP(-5, 8)
    if (xp < 0) throw new Error(`Negative XP: ${xp}`)
    if (xp !== 0) throw new Error(`Expected 0, got ${xp}`)
  })
  test('calcWaterXP: NaN bottles → finite', () => {
    const xp = calcWaterXP(NaN, 8)
    if (!isFinite(xp)) throw new Error(`NaN → non-finite: ${xp}`)
  })
  test('calcWaterXP: null bottles → finite', () => {
    const xp = calcWaterXP(null, 8)
    if (!isFinite(xp)) throw new Error(`null → non-finite: ${xp}`)
  })
  test('calcWaterXP: undefined bottles → finite', () => {
    const xp = calcWaterXP(undefined, 8)
    if (!isFinite(xp)) throw new Error(`undefined → non-finite: ${xp}`)
  })
  test('calcWaterXP: Infinity bottles → capped', () => {
    const xp = calcWaterXP(Infinity, 8)
    if (!isFinite(xp)) throw new Error(`Infinity → non-finite: ${xp}`)
  })
  test('calcWaterXP: -Infinity bottles → 0', () => {
    const xp = calcWaterXP(-Infinity, 8)
    if (!isFinite(xp)) throw new Error(`-Infinity → non-finite: ${xp}`)
  })
  test('calcWaterXP: string "5" → coerced', () => {
    const xp = calcWaterXP('5', 8)
    if (!isFinite(xp)) throw new Error(`string → non-finite: ${xp}`)
    if (xp !== 25) throw new Error(`Expected 25, got ${xp}`)
  })
  test('calcWaterXP: boolean true → 1 bottle', () => {
    const xp = calcWaterXP(true, 8)
    if (xp !== 5) throw new Error(`Expected 5, got ${xp}`)
  })
  test('calcWaterXP: boolean false → 0', () => {
    const xp = calcWaterXP(false, 8)
    if (xp !== 0) throw new Error(`Expected 0, got ${xp}`)
  })
  test('calcWaterXP: empty string → 0', () => {
    const xp = calcWaterXP('', 8)
    if (xp !== 0) throw new Error(`Expected 0, got ${xp}`)
  })
  test('calcWaterXP: goal met', () => { if (calcWaterXP(8, 8) !== 50) throw new Error('wrong') })
  test('calcWaterXP: huge bottles → capped', () => { if (calcWaterXP(100, 8) !== 50) throw new Error('wrong') })
  test('calcWaterXP: null goal → no bonus', () => {
    const xp = calcWaterXP(10, null)
    if (xp !== 50) throw new Error(`Expected 50 (capped, no bonus path), got ${xp}`)
  })
  test('calcWaterXP: zero goal → no bonus', () => {
    const xp = calcWaterXP(5, 0)
    if (xp !== 25) throw new Error(`Expected 25 (no bonus for zero goal), got ${xp}`)
  })
  test('calcWaterXP: NaN goal → no bonus', () => {
    const xp = calcWaterXP(5, NaN)
    if (xp !== 25) throw new Error(`Expected 25 (no bonus for NaN goal), got ${xp}`)
  })
  test('calcWaterXP: MAX_SAFE_INTEGER → capped', () => {
    const xp = calcWaterXP(Number.MAX_SAFE_INTEGER, 8)
    if (xp !== 50) throw new Error(`Expected 50, got ${xp}`)
  })
  test('calcWaterXP: -0 → 0', () => {
    const xp = calcWaterXP(-0, 8)
    if (xp !== 0) throw new Error(`Expected 0, got ${xp}`)
  })

  // --- calcSleepXP ---
  test('calcSleepXP: met=25', () => { if (calcSleepXP(true) !== 25) throw new Error('wrong') })
  test('calcSleepXP: not met=15', () => { if (calcSleepXP(false) !== 15) throw new Error('wrong') })

  // --- formatNumber: adversarial ---
  test('formatNumber: NaN → "0"', () => { if (formatNumber(NaN) !== '0') throw new Error('wrong') })
  test('formatNumber: Infinity → "0"', () => { if (formatNumber(Infinity) !== '0') throw new Error('wrong') })
  test('formatNumber: -Infinity → "0"', () => { if (formatNumber(-Infinity) !== '0') throw new Error('wrong') })
  test('formatNumber: null → "0"', () => { if (formatNumber(null) !== '0') throw new Error('wrong') })
  test('formatNumber: undefined → "0"', () => { if (formatNumber(undefined) !== '0') throw new Error('wrong') })
  test('formatNumber: string → "0"', () => { if (formatNumber('abc') !== '0') throw new Error('wrong') })
  test('formatNumber: normal', () => { if (formatNumber(1234) === '0') throw new Error('wrong') })
  test('formatNumber: negative', () => { if (formatNumber(-100) === '0') throw new Error('wrong') })

  // --- formatXP: adversarial ---
  test('formatXP: NaN → "+0 XP"', () => { if (formatXP(NaN) !== '+0 XP') throw new Error('wrong') })
  test('formatXP: undefined → "+0 XP"', () => { if (formatXP(undefined) !== '+0 XP') throw new Error('wrong') })
  test('formatXP: null → "+0 XP"', () => { if (formatXP(null) !== '+0 XP') throw new Error('wrong') })
  test('formatXP: positive', () => { if (formatXP(50) !== '+50 XP') throw new Error('wrong') })
  test('formatXP: negative', () => { if (formatXP(-20) !== '-20 XP') throw new Error('wrong') })
  test('formatXP: zero', () => { if (formatXP(0) !== '+0 XP') throw new Error('wrong') })

  // --- formatHours: adversarial ---
  test('formatHours: NaN → "0h"', () => { if (formatHours(NaN) !== '0h') throw new Error('wrong') })
  test('formatHours: null → "0h"', () => { if (formatHours(null) !== '0h') throw new Error('wrong') })
  test('formatHours: Infinity → "0h"', () => { if (formatHours(Infinity) !== '0h') throw new Error('wrong') })
  test('formatHours: -Infinity → "0h"', () => { if (formatHours(-Infinity) !== '0h') throw new Error('wrong') })
  test('formatHours: normal', () => { if (formatHours(7.5) !== '7.5h') throw new Error('wrong') })
  test('formatHours: string "8" → "8.0h"', () => { if (formatHours('8') !== '8.0h') throw new Error(`got "${formatHours('8')}"`) })
  test('formatHours: undefined → "0h"', () => { if (formatHours(undefined) !== '0h') throw new Error('wrong') })

  // --- formatDuration: adversarial ---
  test('formatDuration: 0 → "0m"', () => { if (formatDuration(0) !== '0m') throw new Error('wrong') })
  test('formatDuration: null → "0m"', () => { if (formatDuration(null) !== '0m') throw new Error('wrong') })
  test('formatDuration: 90 → "1h 30m"', () => { if (formatDuration(90) !== '1h 30m') throw new Error('wrong') })
  test('formatDuration: 60 → "1h"', () => { if (formatDuration(60) !== '1h') throw new Error('wrong') })
  test('formatDuration: negative → no NaN', () => {
    const r = formatDuration(-30)
    if (r.includes('NaN')) throw new Error(`got "${r}"`)
  })

  // --- getLevelInfo: adversarial (20 levels per spec) ---
  test('getLevelInfo: 0 XP → level 1', () => { if (getLevelInfo(0).level !== 1) throw new Error('wrong') })
  test('getLevelInfo: negative XP → level 1', () => { if (getLevelInfo(-100).level !== 1) throw new Error('wrong') })
  test('getLevelInfo: max XP → level 20', () => {
    const l = getLevelInfo(999999)
    if (l.level !== 20 || !l.isMaxLevel) throw new Error(`Expected level 20 max, got ${l.level}`)
  })
  test('getLevelInfo: boundary 500 → level 2', () => { if (getLevelInfo(500).level !== 2) throw new Error('wrong') })
  test('getLevelInfo: boundary 499 → level 1', () => { if (getLevelInfo(499).level !== 1) throw new Error('wrong') })
  test('getLevelInfo: every boundary correct', () => {
    const boundaries = [0, 500, 1200, 2500, 4500, 7500, 11500, 17000, 24000, 33000, 44000, 58000, 75000, 95000, 130000, 170000, 220000, 310000, 420000, 550000]
    for (let i = 0; i < boundaries.length; i++) {
      const l = getLevelInfo(boundaries[i])
      if (l.level !== i + 1) throw new Error(`XP ${boundaries[i]} → level ${l.level}, expected ${i + 1}`)
    }
  })
  test('getLevelInfo: every sub-boundary correct', () => {
    const boundaries = [0, 500, 1200, 2500, 4500, 7500, 11500, 17000, 24000, 33000, 44000, 58000, 75000, 95000, 130000, 170000, 220000, 310000, 420000, 550000]
    for (let i = 1; i < boundaries.length; i++) {
      const l = getLevelInfo(boundaries[i] - 1)
      if (l.level !== i) throw new Error(`XP ${boundaries[i] - 1} → level ${l.level}, expected ${i}`)
    }
  })
  test('getLevelInfo: fractional XP', () => {
    const l = getLevelInfo(499.999)
    if (l.level !== 1) throw new Error(`499.999 → level ${l.level}, expected 1`)
  })
  test('getLevelInfo: max level progress = 1', () => {
    if (getLevelInfo(550000).progress !== 1) throw new Error('wrong')
  })

  // --- Cross-function: XP accumulation stays finite ---
  test('XP accumulation: random 100 awards stay finite', () => {
    let total = 0
    for (let i = 0; i < 100; i++) {
      total += calcWorkoutXP({ duration_minutes: Math.random() * 200, intensity: ['light', 'moderate', 'intense'][i % 3] })
      total += calcMealXP(i % 2 === 0)
      total += calcWaterXP(Math.random() * 15, 8)
      total += calcSleepXP(i % 3 === 0)
      total += calcMoodXP(i % 4 === 0)
    }
    if (!isFinite(total)) throw new Error(`Accumulated XP is not finite: ${total}`)
    if (total < 0) throw new Error(`Accumulated XP is negative: ${total}`)
  })

  console.log(`  Edge case tests: ${passed} passed, ${failed} failed`)
  return { passed, failed }
}

// ===== RUN =====

console.log('╔══════════════════════════════════════════╗')
console.log('║     FITCREW SIMULATION — EXTRA HARD      ║')
console.log('║     10 Users × 15 Days                   ║')
console.log('╚══════════════════════════════════════════╝')

const edgeResults = runEdgeCaseTests()

console.log('\n══════════════════════════════════════════')
console.log('  15-DAY SIMULATION (10 Users)')
console.log('══════════════════════════════════════════\n')

runSimulation(personas, 15, harness)
printFinalState(personas, harness)

const fran = personas.find(p => p.name === 'Fran')
if (fran.totalXP > 500) harness.warn(`Fran (Ghost) has ${fran.totalXP} XP — seems high for logging only 2 days`)
const jules = personas.find(p => p.name === 'Jules')
if (jules.totalXP < 1000) harness.warn(`Jules (Max) has only ${jules.totalXP} XP after 15 days — seems low`)

harness.printResults('EXTRA HARD', edgeResults)
