import { useSimulationStore } from '../store/useSimulationStore'
import { DemandMatrix } from '../components/simulator/DemandMatrix'
import { RuleConfigPanel } from '../components/simulator/RuleConfigPanel'
import { KpiSummaryCards } from '../components/simulator/KpiSummaryCards'
import { ScheduleGrid } from '../components/simulator/ScheduleGrid'
import { CostImpact } from '../components/simulator/CostImpact'
import { ArrowRight, CalendarClock, Sparkles } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'

const LazyCoverageChart = lazy(() => import('../components/simulator/CoverageChart'))

function greetingForHour(hour: number) { return hour >= 5 && hour < 12 ? 'Bom dia' : hour >= 12 && hour < 18 ? 'Boa tarde' : 'Boa noite' }

export function Dashboard({ userName, organizationId }: { userName: string; organizationId: string }) {
  const result = useSimulationStore(state => state.result)
  const setPage = useSimulationStore(state => state.setPage)
  const rules = useSimulationStore(state => state.rules)
  const [greeting, setGreeting] = useState(() => greetingForHour(new Date().getHours()))
  useEffect(() => { const update = () => setGreeting(greetingForHour(new Date().getHours())); const interval = window.setInterval(update, 60_000); window.addEventListener('focus', update); return () => { window.clearInterval(interval); window.removeEventListener('focus', update) } }, [])
  const week = Math.ceil((((new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime() - new Date(new Date().getFullYear(), 0, 1).getTime()) / 86400000) + new Date(new Date().getFullYear(), 0, 1).getDay() + 1) / 7)
  return <div className="dashboard-page"><div className="welcome-row"><div><div className="date-label"><CalendarClock size={15} /> PLANEJAMENTO OPERACIONAL <span>·</span> SEMANA {week}</div><h1>{greeting}, {userName} <span className="wave">✳</span></h1><p>Veja como sua equipe se distribui nesta semana.</p></div><button className="button button-soft" onClick={() => setPage('scenarios')}><Sparkles size={15} /> Comparar cenários <ArrowRight size={14} /></button></div><div className="kpi-section-label"><span>RESUMO DA SIMULAÇÃO</span><span className="live-dot" /> Atualizado em tempo real</div><KpiSummaryCards /><div className="workspace-grid"><div className="workspace-main"><DemandMatrix /><div id="schedule"><ScheduleGrid organizationId={organizationId} /></div><CostImpact /></div><div className="workspace-side"><RuleConfigPanel /><Suspense fallback={<div className="panel chart-placeholder">Carregando gráfico…</div>}><LazyCoverageChart /></Suspense><div className="legal-note">Estimativas para escala <strong>{rules.model}</strong> · {result.overtimeHours > 0 ? `${result.overtimeHours.toFixed(0)}h extras potenciais` : 'sem hora extra projetada'}. Valores sujeitos a validação da jornada.</div></div></div></div>
}
