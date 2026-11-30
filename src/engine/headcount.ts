import type { DemandCell, Rules } from './types'

export function calculateHeadcount(demand: DemandCell[], rules: Rules, shiftsPerDay = 8): { minimum: number; base: number; requiredWeeklyHours: number } {
  const shiftLength = rules.model === '12x36' ? 12 : shiftsPerDay
  const requiredWeeklyHours = demand.reduce((sum, cell) => sum + cell.people * shiftLength, 0)
  const effectiveHours = Math.max(1, rules.weeklyHours * (1 - rules.absenceRate / 100))
  const base = Math.ceil(requiredWeeklyHours / Math.max(1, rules.weeklyHours))
  return { minimum: Math.ceil(requiredWeeklyHours / effectiveHours), base, requiredWeeklyHours }
}
