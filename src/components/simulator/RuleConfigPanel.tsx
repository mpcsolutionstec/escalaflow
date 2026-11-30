import { useSimulationStore } from '../../store/useSimulationStore'
import type { WorkModel } from '../../engine/types'
import { Clock3, SlidersHorizontal } from 'lucide-react'
const models: { id: WorkModel; name: string; days: string; note: string }[] = [
  { id: '6x1', name: '6×1', days: '6 dias + 1 folga', note: 'Modelo atual' },
  { id: '5x2', name: '5×2', days: '5 dias + 2 folgas', note: 'Mais adotado' },
  { id: '4x3', name: '4×3', days: '4 dias + 3 folgas', note: 'Semana reduzida' },
  { id: '12x36', name: '12×36', days: '12h + 36h descanso', note: 'Turnos contínuos' },
]
export function RuleConfigPanel() {
  const rules = useSimulationStore(state => state.rules)
  const setRules = useSimulationStore(state => state.setRules)
  return <section className="panel rules-panel">
    <div className="section-head compact"><div><p className="eyebrow">PARÂMETROS DA SIMULAÇÃO</p><h2>Regras da jornada</h2></div><SlidersHorizontal size={18} className="muted-icon" /></div>
    <div className="model-picker" role="group" aria-label="Modelo de jornada">{models.map(model => <button key={model.id} onClick={() => setRules({ model: model.id, weeklyHours: model.id === '4x3' ? 32 : model.id === '12x36' ? 42 : model.id === '6x1' ? 44 : 40 })} className={`model-option ${rules.model === model.id ? 'selected' : ''}`}><span className="model-name">{model.name}</span><span className="model-days">{model.days}</span></button>)}</div>
    <div className="rule-fields">
      <label><span><Clock3 size={14} /> Carga horária semanal</span><div className="field-with-unit"><input type="number" min={12} max={60} value={rules.weeklyHours} onChange={e => setRules({ weeklyHours: Number(e.target.value) })} /><small>horas</small></div></label>
      <label><span>Absenteísmo previsto</span><div className="field-with-unit"><input type="number" min={0} max={50} step={0.5} value={rules.absenceRate} onChange={e => setRules({ absenceRate: Number(e.target.value) })} /><small>%</small></div></label>
      <label><span>Equipe atual</span><div className="field-with-unit"><input type="number" min={0} max={999} value={rules.currentHeadcount} onChange={e => setRules({ currentHeadcount: Number(e.target.value) })} /><small>pessoas</small></div></label>
      <label><span>Custo por hora</span><div className="field-with-unit"><small>R$</small><input type="number" min={0} step={0.5} value={rules.hourlyCost} onChange={e => setRules({ hourlyCost: Number(e.target.value) })} /></div></label>
      <label><span>Adicional de hora extra</span><div className="field-with-unit"><input type="number" min={1} max={3} step={0.1} value={rules.overtimeMultiplier} onChange={e => setRules({ overtimeMultiplier: Number(e.target.value) })} /><small>×</small></div></label>
    </div>
    <div className="rules-note"><span className="note-icon">i</span> As regras consideram a jornada semanal informada. Consulte o sindicato da categoria para validar convenções coletivas.</div>
  </section>
}
