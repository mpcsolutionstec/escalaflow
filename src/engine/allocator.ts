import type { Assignment, CoverageCell, DayId, DemandCell, Rules, ShiftId } from './types'

export const DAYS: DayId[] = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom']
const SHIFTS: ShiftId[] = ['manha', 'tarde', 'noite']
const REST_DAYS: Record<Rules['model'], number> = { '6x1': 1, '5x2': 2, '4x3': 3, '12x36': 3 }

export function allocateSchedule(demand: DemandCell[], headcount: number, rules: Rules): { assignments: Assignment[]; coverageByCell: CoverageCell[]; weeklyHoursPerEmployee: number[] } {
  const availability = Array.from({ length: headcount }, () => Array(7).fill(0) as number[])
  const assignments: Assignment[] = []
  const coverageByCell: CoverageCell[] = []
  const maxDays = 7 - REST_DAYS[rules.model]
  const shiftLength = rules.model === '12x36' ? 12 : 8
  const sorted = [...demand].sort((a, b) => b.people - a.people)
  for (const cell of sorted) {
    const dayIndex = DAYS.indexOf(cell.day)
    const shiftIndex = SHIFTS.indexOf(cell.shift)
    let scheduled = 0
    const candidateOrder = Array.from({ length: headcount }, (_, person) => person).sort((left, right) => {
      const leftDays = availability[left].filter(Boolean).length
      const rightDays = availability[right].filter(Boolean).length
      if (leftDays !== rightDays) return leftDays - rightDays
      const rotation = (dayIndex + shiftIndex) % Math.max(1, headcount)
      return ((left - rotation + headcount) % headcount) - ((right - rotation + headcount) % headcount)
    })
    for (const person of candidateOrder) {
      if (scheduled >= cell.people) break
      const alreadyWorked = availability[person].filter(Boolean).length
      const hasShiftConflict = availability[person][dayIndex] !== 0
      const weeklyCap = rules.model === '12x36' ? Math.ceil(rules.weeklyHours / shiftLength) : Math.floor(rules.weeklyHours / shiftLength)
      if (hasShiftConflict || alreadyWorked >= Math.min(maxDays, weeklyCap)) continue
      availability[person][dayIndex] = shiftIndex + 1
      assignments.push({ employee: person + 1, day: cell.day, shift: cell.shift })
      scheduled++
    }
    coverageByCell.push({ ...cell, required: cell.people, scheduled, gap: Math.max(0, cell.people - scheduled) })
  }
  const weeklyHoursPerEmployee = availability.map(days => days.filter(Boolean).length * shiftLength)
  return { assignments, coverageByCell, weeklyHoursPerEmployee }
}
