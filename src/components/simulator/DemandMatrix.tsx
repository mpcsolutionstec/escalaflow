import { useSimulationStore, days, shifts, presets } from '../../store/useSimulationStore'
import type { DemandCell } from '../../engine/types'
import { ChevronDown, Copy, RotateCcw } from 'lucide-react'
import { useState } from 'react'

export function DemandMatrix() {
  const demand = useSimulationStore(state => state.demand)
  const setDemand = useSimulationStore(state => state.setDemand)
  const usePreset = useSimulationStore(state => state.usePreset)
  const [preset, setPreset] = useState<keyof typeof presets>('Varejo')
  const [toast, setToast] = useState('')
  const current = (day: string, shift: string) => demand.find(cell => cell.day === day && cell.shift === shift)?.people ?? 0
  const total = (shift: string) => demand.filter(cell => cell.shift === shift).reduce((sum, cell) => sum + cell.people, 0)
  const copyWeek = async () => {
    const text = ['Turno,Seg,Ter,Qua,Qui,Sex,Sáb,Dom', ...shifts.map(shift => [shift.name, ...days.map(day => current(day.id, shift.id))].join(','))].join('\n')
    try { await navigator.clipboard.writeText(text); setToast('Grade copiada'); setTimeout(() => setToast(''), 2000) } catch { setToast('Não foi possível copiar'); setTimeout(() => setToast(''), 2000) }
  }
  return <section className="panel demand-panel">
    <div className="section-head">
      <div><p className="eyebrow">PLANEJAMENTO DA OPERAÇÃO</p><h2>Demanda por turno</h2><p className="subtle">Dimensione a equipe necessária para cada período</p></div>
      <div className="matrix-actions">
        <label className="preset-select"><select value={preset} onChange={event => { const choice = event.target.value as keyof typeof presets; setPreset(choice); usePreset(choice) }}>{Object.keys(presets).map(name => <option key={name}>{name}</option>)}</select><ChevronDown size={15} /></label>
        <button className="icon-button" onClick={copyWeek} title="Copiar escala como CSV"><Copy size={16} /></button>
        <button className="icon-button" onClick={() => usePreset('Varejo')} title="Restaurar valores"><RotateCcw size={16} /></button>
      </div>
    </div>
    {toast && <div className="toast">{toast}</div>}
    <div className="table-scroll"><table className="demand-table"><thead><tr><th className="shift-head">Turno</th>{days.map(day => <th key={day.id}>{day.label}</th>)}<th>Total</th></tr></thead><tbody>{shifts.map(shift => <tr key={shift.id}><th className="shift-cell"><span className={`shift-dot dot-${shift.id}`} />{shift.name}<small>{shift.hours}</small></th>{days.map(day => <td key={day.id}><input aria-label={`${shift.name} ${day.label}`} min={0} max={99} value={current(day.id, shift.id)} onChange={event => setDemand(day.id, shift.id, Number(event.target.value))} /></td>)}<td className="row-total">{total(shift.id)}</td></tr>)}<tr className="total-row"><th>Total</th>{days.map(day => <td key={day.id}>{demand.filter((cell: DemandCell) => cell.day === day.id).reduce((sum, cell) => sum + cell.people, 0)}</td>)}<td>{demand.reduce((sum, cell) => sum + cell.people, 0)}</td></tr></tbody></table></div>
    <div className="matrix-foot"><span><span className="legend-dot" />Pessoas simultâneas necessárias</span><span>Ajuste os valores para recalcular em tempo real</span></div>
  </section>
}
