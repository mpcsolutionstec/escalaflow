import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { simulate } from '../engine/simulate'
import { deleteScenarioRecord, saveScenarioRecord } from '../lib/supabase'
import type { DayId, DemandCell, Rules, Shift, SimulationResult, WorkModel } from '../engine/types'

export const days: { id: DayId; label: string }[] = [
  { id: 'seg', label: 'Seg' }, { id: 'ter', label: 'Ter' }, { id: 'qua', label: 'Qua' }, { id: 'qui', label: 'Qui' }, { id: 'sex', label: 'Sex' }, { id: 'sab', label: 'Sáb' }, { id: 'dom', label: 'Dom' },
]
export const shifts: Shift[] = [
  { id: 'manha', name: 'Manhã', hours: '06h–14h', start: '06:00', end: '14:00' },
  { id: 'tarde', name: 'Tarde', hours: '14h–22h', start: '14:00', end: '22:00' },
  { id: 'noite', name: 'Noite', hours: '22h–06h', start: '22:00', end: '06:00' },
]
export const presets = {
  Varejo: { manha: [3, 3, 3, 3, 4, 5, 4], tarde: [4, 4, 4, 4, 5, 6, 5], noite: [0, 0, 0, 0, 0, 0, 0] },
  Supermercado: { manha: [6, 6, 6, 6, 8, 9, 7], tarde: [6, 6, 6, 7, 9, 10, 8], noite: [2, 2, 2, 2, 2, 3, 2] },
  Atendimento: { manha: [8, 8, 8, 8, 10, 4, 0], tarde: [8, 8, 8, 8, 10, 4, 0], noite: [4, 4, 4, 4, 5, 0, 0] },
}
type PresetName = keyof typeof presets
const makeDemand = (values: typeof presets[PresetName]): DemandCell[] => shifts.flatMap(shift => days.map((day, i) => ({ day: day.id, shift: shift.id, people: values[shift.id][i] })))
const initialRules: Rules = { model: '5x2', weeklyHours: 40, absenceRate: 8, currentHeadcount: 12, hourlyCost: 18, overtimeMultiplier: 1.5 }
const initialDemand = makeDemand(presets.Varejo)
export interface SavedScenario { id: string; name: string; model: WorkModel; result: SimulationResult; rules: Rules; demand?: DemandCell[] }
export type AppPage = 'dashboard' | 'scenarios' | 'employees' | 'sectors'
interface SimulationStore {
  demand: DemandCell[]; rules: Rules; result: SimulationResult; activePage: AppPage; saved: SavedScenario[]; cloudNotice: string; ownerUserId: string | null
  setDemand: (day: DayId, shift: DemandCell['shift'], people: number) => void
  applySimulation: (demand: DemandCell[], rules: Rules) => void
  setRules: (rules: Partial<Rules>) => void; usePreset: (name: PresetName) => void
  setPage: (page: AppPage) => void; saveScenario: () => void; loadScenario: (id: string) => void
  setCloudNotice: (notice: string) => void
  mergeSaved: (scenarios: SavedScenario[]) => void
  deleteScenario: (id: string) => void
  setOwnerUserId: (id: string | null) => void
  resetWorkspace: () => void
}
export const useSimulationStore = create<SimulationStore>()(persist((set, get) => ({
  demand: initialDemand, rules: initialRules, result: simulate(initialDemand, initialRules), activePage: 'dashboard', saved: [], cloudNotice: '', ownerUserId: null,
  setDemand: (day, shift, people) => set(state => { const demand = state.demand.map(cell => cell.day === day && cell.shift === shift ? { ...cell, people: Math.max(0, Math.min(99, people || 0)) } : cell); return { demand, result: simulate(demand, state.rules) } }),
  applySimulation: (demand, rules) => set({ demand, rules, result: simulate(demand, rules) }),
  setRules: changes => set(state => { const rules = { ...state.rules, ...changes }; return { rules, result: simulate(state.demand, rules) } }),
  usePreset: name => set(state => ({ demand: makeDemand(presets[name]), result: simulate(makeDemand(presets[name]), state.rules) })),
  setPage: activePage => set({ activePage }),
  saveScenario: () => { const state = get(); const name = `${state.rules.model} · ${new Date().toLocaleDateString('pt-BR')}`; const scenario = { id: crypto.randomUUID(), name, model: state.rules.model, rules: { ...state.rules }, result: structuredClone(state.result) }; set({ saved: [...state.saved, scenario], cloudNotice: 'Cenário salvo neste dispositivo.' }); void saveScenarioRecord(scenario.id, name, scenario.model, scenario.rules, scenario.result).then(() => set({ cloudNotice: 'Cenário sincronizado com o Supabase.' })).catch(() => set({ cloudNotice: 'Cenário local salvo. Conecte o Supabase para sincronizar.' })) },
  setCloudNotice: cloudNotice => set({ cloudNotice }),
  mergeSaved: scenarios => set(state => ({ saved: [...scenarios, ...state.saved.filter(local => !scenarios.some(remote => remote.id === local.id))] })),
  deleteScenario: id => { set(state => ({ saved: state.saved.filter(item => item.id !== id) })); void deleteScenarioRecord(id).then(() => set({ cloudNotice: 'Cenário removido.' })).catch(() => set({ cloudNotice: 'Cenário removido deste dispositivo; não foi possível sincronizar a exclusão.' })) },
  setOwnerUserId: ownerUserId => set({ ownerUserId }),
  resetWorkspace: () => set({ demand: initialDemand, rules: initialRules, result: simulate(initialDemand, initialRules), activePage: 'dashboard', saved: [], cloudNotice: '', ownerUserId: null }),
  loadScenario: id => { const scenario = get().saved.find(item => item.id === id); if (scenario) { const demand = scenario.demand ?? get().demand; set({ demand, rules: scenario.rules, result: simulate(demand, scenario.rules) }) } },
}), { name: 'escalaflow-simulation', partialize: state => ({ demand: state.demand, rules: state.rules, result: state.result, saved: state.saved, activePage: state.activePage, ownerUserId: state.ownerUserId }) }))
