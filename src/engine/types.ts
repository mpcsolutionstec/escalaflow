export type ShiftId = 'manha' | 'tarde' | 'noite'
export type DayId = 'seg' | 'ter' | 'qua' | 'qui' | 'sex' | 'sab' | 'dom'
export type WorkModel = '6x1' | '5x2' | '4x3' | '12x36'
export interface DemandCell { day: DayId; shift: ShiftId; people: number }
export interface Shift { id: ShiftId; name: string; hours: string; start: string; end: string }
export interface Rules { model: WorkModel; weeklyHours: number; absenceRate: number; currentHeadcount: number; hourlyCost: number; overtimeMultiplier: number }
export interface Assignment { employee: number; day: DayId; shift: ShiftId }
export interface CoverageCell { day: DayId; shift: ShiftId; required: number; scheduled: number; gap: number }
export interface SimulationResult {
  headcount: number; baseHeadcount: number; coverage: number; bottlenecks: number; idleHours: number
  overtimeHours: number; monthlyCost: number; projectedCost: number; monthlyOvertimeCost: number
  assignments: Assignment[]; coverageByCell: CoverageCell[]; weeklyHoursPerEmployee: number[]
}
