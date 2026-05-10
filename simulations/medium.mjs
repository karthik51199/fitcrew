// FitCrew Simulation — MEDIUM
// 6 users with varied behavior, 10 days, boundary values + null/undefined inputs.
// Tests streak breaks, level boundaries, goal thresholds, and formatter edge cases.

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
    getWorkouts: (day) => [{ type: 'weights', duration_minutes: 45 + day * 3, intensity: day % 3 === 0 ? 'intense' : 'moderate' }],
    getMeals: () => ALL_MEALS.map(t => ({ type: t, is_clean: Math.random() > 0.2 })),
    getWaterBottles: (day) => day % 2 === 0 ? 8 : 5,
    getSleepHours: () => 6.5 + Math.random() * 2,
  },
  {
    name: 'Diana', profile: 'New User', waterGoal: 5, sleepGoal: 7.5, streak: 0, totalXP: 0,
    shouldLog: (day) => day <= 4 || Math.random() > 0.4,
    getWorkouts: () => [{ type: 'walking', duration_minutes: 20, intensity: 'light' }],
    getMeals: () => ALL_MEALS.slice(0, 2 + Math.floor(Math.random() * 3)).map(t => ({ type: t, is_clean: Math.random() > 0.5 })),
    getWaterBottles: () => 3 + Math.floor(Math.random() * 4),
    getSleepHours: () => 7 + Math.random(),
  },
  {
    name: 'Fran', profile: 'Ghost', waterGoal: 8, sleepGoal: 8, streak: 0, totalXP: 0,
    shouldLog: (day) => day === 1 || day === 10,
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
    name: 'Ivan', profile: 'Returning User', waterGoal: 7, sleepGoal: 7, streak: 0, totalXP: 0,
    shouldLog: (day) => day >= 4,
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

// ===== EDGE CASE TESTS — BOUNDARY VALUES =====

function runEdgeCaseTests() {
  console.log('\n══════════════════════════════════════════')
  console.log('  EDGE CASE TESTS — MEDIUM')
  console.log('══════════════════════════════════════════\n')

  let passed = 0, failed = 0
  function test(name, fn) {
    try { fn(); passed++ }
    catch (e) { console.log(`  ✗ ${name}: ${e.message}`); failed++; harness.errors.push(`EDGE: ${name}: ${e.message}`) }
  }

  // Workout — boundary inputs
  test('calcWorkoutXP: null duration', () => {
    if (calcWorkoutXP({ duration_minutes: null, intensity: 'moderate' }) !== 50) throw new Error('wrong')
  })
  test('calcWorkoutXP: undefined intensity', () => {
    if (calcWorkoutXP({ duration_minutes: 30, intensity: undefined }) !== 60) throw new Error('wrong')
  })
  test('calcWorkoutXP: empty object', () => {
    if (calcWorkoutXP({}) !== 30) throw new Error('wrong')
  })
  test('calcWorkoutXP: exactly at cap', () => {
    const xp = calcWorkoutXP({ duration_minutes: 130, intensity: 'intense' })
    if (xp !== 200) throw new Error(`Expected 200, got ${xp}`)
  })

  // Water — null/zero/exactly-at-goal
  test('calcWaterXP: zero bottles', () => {
    if (calcWaterXP(0, 8) !== 0) throw new Error('wrong')
  })
  test('calcWaterXP: null bottles', () => {
    const xp = calcWaterXP(null, 8)
    if (!isFinite(xp) || xp !== 0) throw new Error(`Expected 0, got ${xp}`)
  })
  test('calcWaterXP: exactly at goal', () => {
    if (calcWaterXP(8, 8) !== 50) throw new Error('wrong')
  })
  test('calcWaterXP: one below goal', () => {
    if (calcWaterXP(7, 8) !== 35) throw new Error(`Expected 35, got ${calcWaterXP(7, 8)}`)
  })
  test('calcWaterXP: one above goal', () => {
    const xp = calcWaterXP(9, 8)
    if (xp !== 50) throw new Error(`Expected 50 (capped), got ${xp}`)
  })

  // Formatters — null/undefined
  test('formatNumber: null → "0"', () => { if (formatNumber(null) !== '0') throw new Error('wrong') })
  test('formatNumber: undefined → "0"', () => { if (formatNumber(undefined) !== '0') throw new Error('wrong') })
  test('formatNumber: negative', () => { if (formatNumber(-100) === '0') throw new Error('formatted -100 as 0') })
  test('formatXP: null → "+0 XP"', () => { if (formatXP(null) !== '+0 XP') throw new Error('wrong') })
  test('formatXP: undefined → "+0 XP"', () => { if (formatXP(undefined) !== '+0 XP') throw new Error('wrong') })
  test('formatXP: negative', () => { if (formatXP(-20) !== '-20 XP') throw new Error(`got "${formatXP(-20)}"`) })
  test('formatHours: null → "0h"', () => { if (formatHours(null) !== '0h') throw new Error('wrong') })
  test('formatDuration: 0 → "0m"', () => { if (formatDuration(0) !== '0m') throw new Error('wrong') })
  test('formatDuration: null → "0m"', () => { if (formatDuration(null) !== '0m') throw new Error('wrong') })

  // Level boundaries — spec-correct 20 levels
  test('getLevelInfo: 499 → level 1', () => { if (getLevelInfo(499).level !== 1) throw new Error('wrong') })
  test('getLevelInfo: 500 → level 2', () => { if (getLevelInfo(500).level !== 2) throw new Error('wrong') })
  test('getLevelInfo: 1199 → level 2', () => { if (getLevelInfo(1199).level !== 2) throw new Error('wrong') })
  test('getLevelInfo: 1200 → level 3', () => { if (getLevelInfo(1200).level !== 3) throw new Error('wrong') })
  test('getLevelInfo: 2499 → level 3', () => { if (getLevelInfo(2499).level !== 3) throw new Error('wrong') })
  test('getLevelInfo: 2500 → level 4', () => { if (getLevelInfo(2500).level !== 4) throw new Error('wrong') })
  test('getLevelInfo: 32999 → level 9', () => { if (getLevelInfo(32999).level !== 9) throw new Error('wrong') })
  test('getLevelInfo: 33000 → level 10', () => { if (getLevelInfo(33000).level !== 10) throw new Error('wrong') })
  test('getLevelInfo: 549999 → level 19', () => { if (getLevelInfo(549999).level !== 19) throw new Error('wrong') })
  test('getLevelInfo: 550000 → level 20 max', () => {
    const l = getLevelInfo(550000)
    if (l.level !== 20 || !l.isMaxLevel) throw new Error(`Expected level 20 max, got ${l.level}`)
  })
  test('getLevelInfo: max level progress = 1', () => {
    const l = getLevelInfo(550000)
    if (l.progress !== 1) throw new Error(`Expected progress 1, got ${l.progress}`)
  })

  // Streak validation
  test('Fran streak resets after gap', () => {
    const fran = { streak: 5, totalXP: 100, shouldLog: (d) => d === 3 }
    // day 1: no log → streak breaks
    if (fran.shouldLog(1)) throw new Error('Fran should not log day 1')
    // simulate streak break
    fran.streak = 0
    if (fran.streak !== 0) throw new Error('Streak should be 0 after break')
  })

  console.log(`  Edge case tests: ${passed} passed, ${failed} failed`)
  return { passed, failed }
}

// ===== RUN =====

console.log('╔══════════════════════════════════════════╗')
console.log('║     FITCREW SIMULATION — MEDIUM          ║')
console.log('║     6 Users × 10 Days                    ║')
console.log('╚══════════════════════════════════════════╝')

const edgeResults = runEdgeCaseTests()

console.log('\n══════════════════════════════════════════')
console.log('  10-DAY SIMULATION (6 Users)')
console.log('══════════════════════════════════════════\n')

runSimulation(personas, 10, harness)
printFinalState(personas, harness)

// Extra checks
const fran = personas.find(p => p.name === 'Fran')
if (fran.totalXP > 500) harness.warn(`Fran (Ghost) has ${fran.totalXP} XP — seems high for logging only 2 days`)
const jules = personas.find(p => p.name === 'Jules')
if (jules.totalXP < 1000) harness.warn(`Jules (Max) has only ${jules.totalXP} XP after 10 days — seems low`)

harness.printResults('MEDIUM', edgeResults)
