// FitCrew Simulation — BASIC
// 3 happy-path users, 5 days, valid inputs only.
// Quick sanity check that XP math, levels, and formatters work correctly.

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
    getWorkouts: (day) => [{ type: 'weights', duration_minutes: 45 + day, intensity: day % 2 === 0 ? 'intense' : 'moderate' }],
    getMeals: () => ALL_MEALS.map(t => ({ type: t, is_clean: Math.random() > 0.3 })),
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
    name: 'Carlos', profile: 'Casual', waterGoal: 4, sleepGoal: 6, streak: 0, totalXP: 0,
    shouldLog: (day, tracker) => {
      const isWeekend = (day % 7 === 6 || day % 7 === 0)
      return isWeekend || tracker === 'meals'
    },
    getWorkouts: () => [{ type: 'running', duration_minutes: 25, intensity: 'moderate' }],
    getMeals: () => ALL_MEALS.slice(0, 2).map(t => ({ type: t, is_clean: Math.random() > 0.5 })),
    getWaterBottles: () => 3,
    getSleepHours: () => 6.5,
  },
]

// ===== EDGE CASE TESTS (happy path only) =====

function runEdgeCaseTests() {
  console.log('\n══════════════════════════════════════════')
  console.log('  EDGE CASE TESTS — BASIC')
  console.log('══════════════════════════════════════════\n')

  let passed = 0, failed = 0
  function test(name, fn) {
    try { fn(); passed++ }
    catch (e) { console.log(`  ✗ ${name}: ${e.message}`); failed++; harness.errors.push(`EDGE: ${name}: ${e.message}`) }
  }

  // Workout XP — normal inputs
  test('calcWorkoutXP: base only', () => {
    const xp = calcWorkoutXP({ duration_minutes: 0, intensity: 'light' })
    if (xp !== 30) throw new Error(`Expected 30, got ${xp}`)
  })
  test('calcWorkoutXP: moderate 30min', () => {
    const xp = calcWorkoutXP({ duration_minutes: 30, intensity: 'moderate' })
    if (xp !== 80) throw new Error(`Expected 80, got ${xp}`)
  })
  test('calcWorkoutXP: intense capped', () => {
    const xp = calcWorkoutXP({ duration_minutes: 200, intensity: 'intense' })
    if (xp !== 200) throw new Error(`Expected 200, got ${xp}`)
  })

  // Meal XP
  test('calcMealXP: clean=15', () => { if (calcMealXP(true) !== 15) throw new Error('wrong') })
  test('calcMealXP: junk=10', () => { if (calcMealXP(false) !== 10) throw new Error('wrong') })

  // Water XP
  test('calcWaterXP: below goal', () => {
    const xp = calcWaterXP(4, 8)
    if (xp !== 20) throw new Error(`Expected 20, got ${xp}`)
  })
  test('calcWaterXP: at goal (capped)', () => {
    const xp = calcWaterXP(8, 8)
    if (xp !== 50) throw new Error(`Expected 50, got ${xp}`)
  })

  // Sleep XP
  test('calcSleepXP: met=25', () => { if (calcSleepXP(true) !== 25) throw new Error('wrong') })
  test('calcSleepXP: not met=15', () => { if (calcSleepXP(false) !== 15) throw new Error('wrong') })

  // Mood XP
  test('calcMoodXP: with journal', () => { if (calcMoodXP(true) !== 15) throw new Error('wrong') })
  test('calcMoodXP: without journal', () => { if (calcMoodXP(false) !== 10) throw new Error('wrong') })

  // Weight XP
  test('calcWeightXP: always 10', () => { if (calcWeightXP() !== 10) throw new Error('wrong') })

  // Formatters — valid inputs
  test('formatNumber: 1234', () => { if (formatNumber(1234) === '0') throw new Error('formatted 1234 as 0') })
  test('formatXP: +50', () => { if (formatXP(50) !== '+50 XP') throw new Error(`got "${formatXP(50)}"`) })
  test('formatHours: 7.5', () => { if (formatHours(7.5) !== '7.5h') throw new Error(`got "${formatHours(7.5)}"`) })
  test('formatDuration: 90', () => { if (formatDuration(90) !== '1h 30m') throw new Error(`got "${formatDuration(90)}"`) })
  test('formatDuration: 60', () => { if (formatDuration(60) !== '1h') throw new Error(`got "${formatDuration(60)}"`) })

  // Level system — normal progression (20 levels per spec)
  test('getLevelInfo: level 1 at 0', () => { if (getLevelInfo(0).level !== 1) throw new Error('wrong') })
  test('getLevelInfo: level 1 at 499', () => { if (getLevelInfo(499).level !== 1) throw new Error('wrong') })
  test('getLevelInfo: level 2 at 500', () => { if (getLevelInfo(500).level !== 2) throw new Error('wrong') })
  test('getLevelInfo: level 20 at 550000', () => {
    const l = getLevelInfo(550000)
    if (l.level !== 20 || !l.isMaxLevel) throw new Error(`Expected level 20 max, got level ${l.level}`)
  })
  test('getLevelInfo: level 10 at 33000', () => { if (getLevelInfo(33000).level !== 10) throw new Error('wrong') })

  console.log(`  Edge case tests: ${passed} passed, ${failed} failed`)
  return { passed, failed }
}

// ===== RUN =====

console.log('╔══════════════════════════════════════════╗')
console.log('║     FITCREW SIMULATION — BASIC           ║')
console.log('║     3 Users × 5 Days                     ║')
console.log('╚══════════════════════════════════════════╝')

const edgeResults = runEdgeCaseTests()

console.log('\n══════════════════════════════════════════')
console.log('  5-DAY SIMULATION (3 Users)')
console.log('══════════════════════════════════════════\n')

runSimulation(personas, 5, harness)
printFinalState(personas, harness)
harness.printResults('BASIC', edgeResults)
