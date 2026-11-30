import { useSimulationStore, days, shifts } from '../../store/useSimulationStore'
import { useMemo } from 'react'
import { CalendarDays, ChevronDown, Download } from 'lucide-react'

export function ScheduleGrid() {
  const result = useSimulationStore(state => state.result)
  const rules = useSimulationStore(state => state.rules)
  const exportCsv = () => {
    const rows = [['Colaborador', ...days.map(day => day.label)], ...Array.from({ length: result.headcount }, (_, index) => [`Colaborador ${String(index + 1).padStart(2, '0')}`, ...days.map(day => {
      const assignment = result.assignments.find(item => item.employee === index + 1 && item.day === day.id)
      return assignment ? shifts.find(shift => shift.id === assignment.shift)?.name ?? 'Trabalho' : 'Folga'
    })])]
    const csv = rows.map(row => row.map(value => `"${value}"`).join(';')).join('\r\n')
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' })); link.download = 'escalaflow-grade-semanal.csv'; link.click(); URL.revokeObjectURL(link.href)
  }
  const employees = useMemo(() => Array.from({ length: Math.min(result.headcount, 18) }, (_, index) => ({ id: index + 1, assignments: result.assignments.filter(item => item.employee === index + 1) })), [result])
  return <section className="panel schedule-panel">
    <div className="section-head"><div><p className="eyebrow">VISÃO DA EQUIPE</p><h2>Grade semanal</h2><p className="subtle">Distribuição estimada por colaborador e dia</p></div><div className="schedule-actions"><label className="week-picker"><CalendarDays size={15} /><select aria-label="Período"><option>Semana atual</option><option>Próxima semana</option></select><ChevronDown size={14} /></label><button className="button button-outline export-button" onClick={exportCsv}><Download size={15} /> Exportar</button></div></div>
    <div className="schedule-legend"><span><i className="legend-work" /> Trabalho</span><span><i className="legend-rest" /> Folga</span><span className="schedule-model">Escala {rules.model}</span></div>
    <div className="table-scroll schedule-scroll"><table className="schedule-table"><thead><tr><th>Equipe</th>{days.map(day => <th key={day.id}>{day.label}</th>)}<th>Horas</th></tr></thead><tbody>{employees.map(person => <tr key={person.id}><th><span className="avatar">{String(person.id).padStart(2, '0')}</span> Pessoa {String(person.id).padStart(2, '0')}</th>{days.map(day => { const assignment = person.assignments.find(item => item.day === day.id); const shift = assignment && shifts.find(item => item.id === assignment.shift); return <td key={day.id}><span className={`schedule-cell ${shift ? `work-${shift.id}` : 'rest'}`}>{shift?.name ?? 'Folga'}</span></td> })}<td className="hours-cell">{result.weeklyHoursPerEmployee[person.id - 1] ?? 0}h</td></tr>)}</tbody></table></div>
    {result.headcount > employees.length && <div className="more-people">+ {result.headcount - employees.length} colaboradores na equipe</div>}
  </section>
}
