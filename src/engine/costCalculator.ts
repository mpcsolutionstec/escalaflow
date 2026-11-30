import type { Rules } from './types'

export function calculateCosts(rules: Rules, headcount: number, requiredWeeklyHours: number) {
  const monthlyCost = headcount * rules.weeklyHours * 4.33 * rules.hourlyCost
  const baseHeadcount = Math.max(1, Math.ceil(requiredWeeklyHours / Math.max(1, rules.weeklyHours)))
  const overtimeHours = Math.max(0, requiredWeeklyHours - baseHeadcount * rules.weeklyHours) * 4.33
  const monthlyOvertimeCost = overtimeHours * rules.hourlyCost * rules.overtimeMultiplier
  const projectedCost = baseHeadcount * rules.weeklyHours * 4.33 * rules.hourlyCost + monthlyOvertimeCost
  return { monthlyCost, projectedCost, overtimeHours, monthlyOvertimeCost }
}
