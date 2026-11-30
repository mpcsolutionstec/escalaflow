import { calculateHeadcount } from './headcount'
import { allocateSchedule } from './allocator'
import { calculateCosts } from './costCalculator'
import type { DemandCell, Rules, SimulationResult } from './types'

export function simulate(demand: DemandCell[], rules: Rules): SimulationResult {
  const sizing = calculateHeadcount(demand, rules)
  const schedule = allocateSchedule(demand, sizing.minimum, rules)
  const required = schedule.coverageByCell.reduce((sum, cell) => sum + cell.required, 0)
  const scheduled = schedule.coverageByCell.reduce((sum, cell) => sum + cell.scheduled, 0)
  const costs = calculateCosts(rules, sizing.minimum, sizing.requiredWeeklyHours)
  const bottlenecks = schedule.coverageByCell.filter(cell => cell.gap > 0).length
  const idleHours = schedule.weeklyHoursPerEmployee.reduce((sum, hours) => sum + Math.max(0, rules.weeklyHours - hours), 0)
  return { headcount: sizing.minimum, baseHeadcount: sizing.base, coverage: required ? scheduled / required * 100 : 100, bottlenecks, idleHours, ...costs, assignments: schedule.assignments, coverageByCell: schedule.coverageByCell, weeklyHoursPerEmployee: schedule.weeklyHoursPerEmployee }
}
