import { useSimulationStore } from '../../store/useSimulationStore'
import { ArrowDownRight, ArrowUpRight, Coins } from 'lucide-react'

const currency = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
export function CostImpact() {
  const result = useSimulationStore(state => state.result)
  const currentHeadcount = useSimulationStore(state => state.rules.currentHeadcount)
  const hiringIsLower = result.monthlyCost <= result.projectedCost
  const difference = Math.abs(result.monthlyCost - result.projectedCost)
  return <section className="panel cost-panel"><div className="section-head compact"><div><p className="eyebrow">CUSTO × HORA EXTRA</p><h2>Impacto financeiro mensal</h2></div><span className="cost-icon"><Coins size={16} /></span></div><div className="cost-options"><div className={`cost-option ${hiringIsLower ? 'cost-recommended' : ''}`}><span>Equipe dimensionada</span><strong>{currency(result.monthlyCost)}</strong><small>{result.headcount} pessoas · jornada regular</small></div><div className={`cost-option ${!hiringIsLower ? 'cost-recommended' : ''}`}><span>Equipe atual + extras</span><strong>{currency(result.projectedCost)}</strong><small>{currentHeadcount} pessoas · {result.overtimeHours.toFixed(0)}h extras estimadas</small></div></div><div className="cost-comparison">{difference ? <><span className="cost-saving-icon">{hiringIsLower ? <ArrowDownRight size={14} /> : <ArrowUpRight size={14} />}</span>{hiringIsLower ? 'Contratar/alocar reduz' : 'Hora extra reduz'} o custo em <strong>{currency(difference)}/mês</strong></> : 'As duas alternativas têm custo mensal semelhante.'}</div><p className="cost-disclaimer">Estimativa simplificada: adicional informado × custo-hora. Não inclui encargos, benefícios ou regras específicas de convenção coletiva.</p></section>
}
