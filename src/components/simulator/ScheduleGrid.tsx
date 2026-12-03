import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, ChevronDown, Download } from 'lucide-react'
import { allocateSchedule } from '../../engine/allocator'
import { listEmployees } from '../../lib/supabase'
import type { EmployeeRecord } from '../../lib/supabase'
import { useSimulationStore, days, shifts } from '../../store/useSimulationStore'

interface Props { organizationId: string }

export function ScheduleGrid({ organizationId }: Props) {
  const result = useSimulationStore(state => state.result)
  const rules = useSimulationStore(state => state.rules)
  const demand = useSimulationStore(state => state.demand)
  const [roster, setRoster] = useState<EmployeeRecord[]>([])
  const [rosterError, setRosterError] = useState('')

  useEffect(() => {
    let active = true
    void listEmployees(organizationId)
      .then(rows => { if (active) { setRoster(rows.filter(row => row.is_active)); setRosterError('') } })
      .catch(() => { if (active) setRosterError('Não foi possível carregar os nomes cadastrados.') })
    return () => { active = false }
  }, [organizationId])

  const schedule = useMemo(() => {
    const count = Math.max(result.headcount, roster.length)
    return { rows: allocateSchedule(demand, count, rules), count }
  }, [demand, result.headcount, roster.length, rules])
  const people = useMemo(() => Array.from({ length: schedule.count }, (_, index) => {
    const employee = roster[index]
    const assignments = schedule.rows.assignments.filter(item => item.employee === index + 1)
    return {
      id: index + 1,
      employee,
      assignments,
      name: employee?.full_name ?? `Vaga estimada ${String(index + 1 - roster.length).padStart(2, '0')}`,
      hours: schedule.rows.weeklyHoursPerEmployee[index] ?? 0,
    }
  }), [roster, schedule])

  const exportCsv = () => {
    const rows = [['Colaborador', ...days.map(day => day.label), 'Horas semanais'], ...people.map(person => [person.name, ...days.map(day => {
      const assignment = person.assignments.find(item => item.day === day.id)
      const shift = assignment && shifts.find(item => item.id === assignment.shift)
      return shift?.name ?? (person.employee && person.assignments.length ? 'Folga' : person.employee ? 'Sem escala' : 'Vaga')
    }), `${person.hours}h`])]
    const csv = rows.map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(';')).join('\r\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }))
    link.download = 'escalaflow-grade-semanal.csv'
    link.click()
    URL.revokeObjectURL(link.href)
  }

  return <section className="panel schedule-panel">
    <div className="section-head"><div><p className="eyebrow">VISÃO DA EQUIPE</p><h2>Grade semanal</h2><p className="subtle">Distribuição por colaborador, turnos de trabalho e folgas.</p></div><div className="schedule-actions"><label className="week-picker"><CalendarDays size={15} /><select aria-label="Período"><option>Semana atual</option><option>Próxima semana</option></select><ChevronDown size={14} /></label><button className="button button-outline export-button" onClick={exportCsv}><Download size={15} /> Exportar</button></div></div>
    <div className="schedule-legend"><span><i className="legend-work" /> Trabalho</span><span><i className="legend-rest" /> Folga</span><span className="schedule-model">Escala {rules.model}</span><span className="schedule-team-count">{roster.length} ativos · {result.headcount} necessários</span></div>
    {rosterError && <div className="schedule-roster-note" role="status">{rosterError} A grade continua mostrando a estimativa.</div>}
    {!roster.length && !rosterError && <div className="schedule-roster-note">Cadastre colaboradores ativos em <strong>Colaboradores</strong> para ver os nomes reais na escala.</div>}
    <div className="table-scroll schedule-scroll"><table className="schedule-table"><thead><tr><th>Colaborador</th>{days.map(day => <th key={day.id}>{day.label}</th>)}<th>Horas</th></tr></thead><tbody>{people.map(person => <tr key={person.id}><th className="schedule-person"><span className="avatar">{person.employee ? person.employee.full_name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() : String(person.id).padStart(2, '0')}</span><span className="schedule-person-name">{person.name}<small>{person.employee?.role_title || (person.employee ? 'Colaborador' : 'Vaga a preencher')}</small></span></th>{days.map(day => { const assignment = person.assignments.find(item => item.day === day.id); const shift = assignment && shifts.find(item => item.id === assignment.shift); const restLabel = person.employee && person.assignments.length ? 'Folga' : person.employee ? 'Sem escala' : 'Vaga'; return <td key={day.id}><span className={`schedule-cell ${shift ? `work-${shift.id}` : person.employee && person.assignments.length ? 'rest' : 'unassigned'}`}>{shift?.name ?? restLabel}</span></td> })}<td className="hours-cell">{person.hours}h</td></tr>)}</tbody></table></div>
    {roster.length > result.headcount && <div className="more-people">A equipe ativa tem {roster.length - result.headcount} colaborador(es) além do headcount mínimo recomendado.</div>}
  </section>
}
