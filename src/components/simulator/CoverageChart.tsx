import { useSimulationStore, days, shifts } from '../../store/useSimulationStore'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartNoAxesCombined } from 'lucide-react'

export function CoverageChart() {
  const result = useSimulationStore(state => state.result)
  const data = days.map(day => ({ day: day.label, necessário: result.coverageByCell.filter(cell => cell.day === day.id).reduce((sum, cell) => sum + cell.required, 0), escalado: result.coverageByCell.filter(cell => cell.day === day.id).reduce((sum, cell) => sum + cell.scheduled, 0) }))
  const totalDemand = result.coverageByCell.reduce((sum, cell) => sum + cell.required, 0)
  const shiftBottlenecks = shifts.filter(shift => result.coverageByCell.some(cell => cell.shift === shift.id && cell.gap > 0)).length
  return <section className="panel chart-panel"><div className="section-head chart-head"><div><p className="eyebrow">DEMANDA × CAPACIDADE</p><h2>Cobertura por dia</h2><p className="subtle">Postos necessários e alocados na semana</p></div><div className="chart-total"><strong>{Math.round(result.coverage)}%</strong><small>cobertura total</small></div></div><div className="chart-legend"><span><i className="chart-needed" /> Necessário</span><span><i className="chart-scheduled" /> Escalado</span></div><div className="chart-wrap">{totalDemand ? <ResponsiveContainer width="100%" height="100%"><BarChart data={data} barGap={5} barCategoryGap="30%" margin={{ top: 8, right: 4, left: -22, bottom: 0 }}><CartesianGrid vertical={false} stroke="#edf0f5" /><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#8b95a5', fontSize: 11 }} dy={9} /><YAxis axisLine={false} tickLine={false} tick={{ fill: '#9aa3b0', fontSize: 10 }} allowDecimals={false} /><Tooltip cursor={{ fill: '#f4f6fb' }} contentStyle={{ borderRadius: 10, border: '1px solid #e8ebf1', fontFamily: 'DM Sans', fontSize: 12 }} /><Bar dataKey="necessário" fill="#e8edf6" radius={[5, 5, 0, 0]} /><Bar dataKey="escalado" fill="#3d68e8" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer> : <div className="empty-chart"><ChartNoAxesCombined size={30} /><span>Adicione demanda para ver a comparação</span></div>}</div><div className="chart-foot"><span>{shiftBottlenecks ? `${shiftBottlenecks} turnos com pontos de atenção` : 'Todos os turnos dentro da capacidade'}</span><span className="chart-foot-total">{totalDemand} postos na semana</span></div></section>
}

export default CoverageChart
