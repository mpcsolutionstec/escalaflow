import { useSimulationStore } from '../../store/useSimulationStore'
import { ArrowDownRight, ArrowUpRight, CircleHelp, DollarSign, UsersRound, Waves } from 'lucide-react'
import { useMemo, useState } from 'react'
const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
export function KpiSummaryCards() {
  const result = useSimulationStore(state => state.result)
  const [active, setActive] = useState<string | null>(null)
  const cards = useMemo(() => [
    { id: 'people', label: 'HEADCOUNT NECESSÁRIO', value: `${result.headcount}`, unit: 'colaboradores', icon: UsersRound, color: 'blue', change: `base de ${result.baseHeadcount}`, hint: 'Quantidade mínima estimada para cobrir a demanda com o absenteísmo configurado.' },
    { id: 'coverage', label: 'COBERTURA DA DEMANDA', value: `${Math.round(result.coverage)}%`, unit: 'do necessário', icon: Waves, color: 'green', change: result.coverage >= 99 ? 'Operação coberta' : 'Requer atenção', hint: 'Percentual de postos que a grade semanal gerada consegue cobrir.' },
    { id: 'gaps', label: 'GARGALOS IDENTIFICADOS', value: `${result.bottlenecks}`, unit: 'turnos descobertos', icon: CircleHelp, color: result.bottlenecks ? 'orange' : 'green', change: result.bottlenecks ? 'Revisar alocação' : 'Sem gargalos', hint: 'Células dia e turno que ficaram abaixo do número de pessoas solicitado.' },
    { id: 'cost', label: 'CUSTO MENSAL ESTIMADO', value: money(result.monthlyCost), unit: 'folha projetada', icon: DollarSign, color: 'purple', change: `${result.idleHours}h de capacidade livre`, hint: 'Projeção simplificada por custo-hora e carga semanal, multiplicada por 4,33 semanas.' },
  ], [result])
  return <div className="kpi-grid">{cards.map(card => <article className="kpi-card" key={card.id}><div className="kpi-top"><span>{card.label}</span><button className="help-button" onClick={() => setActive(active === card.id ? null : card.id)} aria-label={`Sobre ${card.label}`}><card.icon size={17} /></button></div><div className="kpi-value">{card.value}</div><div className="kpi-unit">{card.unit}</div><div className={`kpi-change ${card.color}`}>{card.id === 'coverage' || (card.id === 'gaps' && !result.bottlenecks) ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}{card.change}</div>{active === card.id && <div className="kpi-hint">{card.hint}</div>}</article>)}</div>
}
