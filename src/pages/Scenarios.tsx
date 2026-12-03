import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeftRight, ArrowRight, CalendarDays, CopyPlus, Pencil, Play, Plus, Scale, Trash2, X } from 'lucide-react'
import { simulate } from '../engine/simulate'
import type { Rules, WorkModel } from '../engine/types'
import { deleteOrganizationScenario, listOrganizationScenarios, listSectors, saveOrganizationScenario } from '../lib/supabase'
import type { SectorRecord, SimulationScenarioRecord } from '../lib/supabase'
import { useSimulationStore } from '../store/useSimulationStore'
import { Button } from '../components/ui/Button'
import { useModalNotice } from '../components/ui/ModalNoticeProvider'

interface Props { organizationId: string; userId: string }
const currency = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const modelOptions: { id: WorkModel; name: string; detail: string; hours: number }[] = [
  { id: '6x1', name: '6×1', detail: '6 dias de trabalho · 1 folga', hours: 44 },
  { id: '5x2', name: '5×2', detail: '5 dias de trabalho · 2 folgas', hours: 40 },
  { id: '4x3', name: '4×3', detail: '4 dias de trabalho · 3 folgas', hours: 32 },
  { id: '12x36', name: '12×36', detail: '12h de trabalho · 36h de descanso', hours: 42 },
]

export function Scenarios({ organizationId, userId }: Props) {
  const { confirm } = useModalNotice()
  const demand = useSimulationStore(state => state.demand)
  const rules = useSimulationStore(state => state.rules)
  const current = useSimulationStore(state => state.result)
  const applySimulation = useSimulationStore(state => state.applySimulation)
  const setPage = useSimulationStore(state => state.setPage)
  const [sectors, setSectors] = useState<SectorRecord[]>([])
  const [rows, setRows] = useState<SimulationScenarioRecord[]>([])
  const [sectorId, setSectorId] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({ name: '', model: rules.model as WorkModel, isBaseline: false })
  const [showForm, setShowForm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const refresh = async () => {
    setLoading(true)
    try {
      const [availableSectors, scenarios] = await Promise.all([listSectors(organizationId), listOrganizationScenarios(organizationId)])
      setSectors(availableSectors); setRows(scenarios); setSectorId(current => availableSectors.some(item => item.id === current) ? current : availableSectors[0]?.id ?? ''); setError('')
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Não foi possível carregar os cenários.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void refresh() }, [organizationId])

  const compare = useMemo(() => modelOptions.map(model => ({ ...model, result: simulate(demand, { ...rules, model: model.id, weeklyHours: model.hours }) })), [current, demand, rules])
  const openForm = () => { setEditingId(null); setForm({ name: `${rules.model} · ${new Date().toLocaleDateString('pt-BR')}`, model: rules.model, isBaseline: false }); setError(''); setShowForm(true) }
  const editScenario = (scenario: SimulationScenarioRecord) => { setEditingId(scenario.id); setSectorId(scenario.sector_id); setForm({ name: scenario.name, model: scenario.scale_model, isBaseline: scenario.is_baseline }); setError(''); setShowForm(true) }
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!sectorId) { setError('Cadastre ou selecione um setor antes de salvar um cenário.'); return }
    setBusy(true); setError('')
    try {
      const model = modelOptions.find(item => item.id === form.model)!
      const scenarioRules: Rules = { ...rules, model: model.id, weeklyHours: model.hours }
      const result = simulate(demand, scenarioRules)
      const scenario = await saveOrganizationScenario({ id: editingId ?? undefined, organization_id: organizationId, sector_id: sectorId, created_by: userId, name: form.name.trim(), scale_model: model.id, is_baseline: form.isBaseline, rules_json: scenarioRules, demand_matrix_json: demand, result_summary_json: result, schedule_grid_json: result.assignments })
      setRows(currentRows => [scenario, ...currentRows.filter(item => item.id !== scenario.id)]); setShowForm(false)
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Não foi possível salvar o cenário.') }
    finally { setBusy(false) }
  }
  const remove = async (scenario: SimulationScenarioRecord) => {
    const accepted = await confirm({ title: `Excluir o cenário “${scenario.name}”?`, message: 'Este cenário será removido da empresa e não poderá ser recuperado.', tone: 'danger', confirmLabel: 'Excluir cenário' })
    if (!accepted) return
    try { await deleteOrganizationScenario(scenario.id); setRows(currentRows => currentRows.filter(item => item.id !== scenario.id)) }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Não foi possível excluir o cenário.') }
  }
  const load = (scenario: SimulationScenarioRecord) => {
    applySimulation(scenario.demand_matrix_json, scenario.rules_json); setPage('dashboard')
  }

  return <div className="scenarios-page"><div className="page-title-row"><div><p className="eyebrow">PLANEJAMENTO ESTRATÉGICO</p><h1>Cenários e simulações</h1><p className="subtle">Compare escalas, rode simulações e salve versões para sua empresa.</p></div><Button variant="primary" className="button-primary" onClick={openForm}><Plus size={16} /> Novo cenário</Button></div>
    {error && !showForm && <div className="management-error" role="alert">{error}</div>}
    <section className="panel comparison-panel"><div className="section-head"><div><h2>Comparativo de modelos</h2><p className="subtle">Projeção calculada com a demanda configurada no simulador.</p></div><span className="compare-badge"><ArrowLeftRight size={14} /> VISÃO COMPARATIVA</span></div><div className="scenario-cards">{compare.map((scenario, index) => <article className={`scenario-card ${scenario.id === rules.model ? 'scenario-highlight' : ''}`} key={scenario.id}><div className="scenario-card-top"><span className="scenario-index">0{index + 1}</span>{scenario.id === rules.model && <span className="recommended-badge">SELECIONADA</span>}<button className="icon-button" aria-label={`Aplicar escala ${scenario.name}`} onClick={() => { applySimulation(demand, { ...rules, model: scenario.id, weeklyHours: scenario.hours }); setPage('dashboard') }}><ArrowRight size={16} /></button></div><h3>{scenario.name}</h3><p>{scenario.detail}</p><div className="scenario-metric"><span>Equipe estimada</span><strong>{scenario.result.headcount} <small>pessoas</small></strong></div><div className="scenario-metric"><span>Custo mensal</span><strong>{currency(scenario.result.monthlyCost)}</strong></div><div className="scenario-metric"><span>Cobertura</span><strong>{Math.round(scenario.result.coverage)}%</strong></div><button className="scenario-apply" onClick={() => { applySimulation(demand, { ...rules, model: scenario.id, weeklyHours: scenario.hours }); setPage('dashboard') }}>Usar no simulador <ArrowRight size={14} /></button></article>)}</div><div className="scenario-run-hint"><Play size={14} /><span>Simulação atualizada em tempo real com sua matriz de demanda.</span><button onClick={() => setPage('dashboard')}>Editar demanda <ArrowRight size={13} /></button></div></section>
    <section className="panel saved-panel organization-scenarios"><div className="section-head"><div><h2>Cenários da empresa</h2><p className="subtle">Salvos com demanda, regras, resultado e escala por setor.</p></div><span className="saved-count">{rows.length}</span></div>{loading ? <div className="management-empty">Carregando cenários…</div> : rows.length ? <div className="saved-list">{rows.map(scenario => { const result = scenario.result_summary_json; return <article className="saved-row organization-scenario-row" key={scenario.id}><div className="saved-icon"><Scale size={17} /></div><div className="saved-info"><strong>{scenario.name}{scenario.is_baseline && <span className="baseline-tag">BASELINE</span>}</strong><span>{scenario.scale_model} · {sectors.find(sector => sector.id === scenario.sector_id)?.name ?? 'Setor'} · {result.headcount} pessoas · cobertura {Math.round(result.coverage)}%</span></div><span className="saved-cost">{currency(result.monthlyCost)}</span><button className="button button-soft mini-action" onClick={() => load(scenario)}>Simular</button><button className="icon-button" title="Editar cenário" onClick={() => editScenario(scenario)}><Pencil size={14} /></button><button className="icon-button danger-action" title="Excluir cenário" onClick={() => void remove(scenario)}><Trash2 size={15} /></button></article> })}</div> : <div className="empty-saved"><div className="empty-icon"><CopyPlus size={21} /></div><strong>Nenhum cenário salvo para esta empresa</strong><span>Crie um cenário para guardar uma simulação e comparar resultados.</span></div>}</section>
    <aside className="insight-card scenario-insight"><div className="insight-icon"><CalendarDays size={18} /></div><p className="eyebrow">PLANEJE COM CONFIANÇA</p><h3>Decisões melhores começam com uma visão clara.</h3><p>Compare necessidade de equipe e custo projetado antes de alterar a jornada da operação.</p><div className="insight-rule" /><small>As projeções são estimativas e devem ser validadas com dados de folha e acordos coletivos.</small></aside>
    {showForm && <div className="modal-scrim" onMouseDown={event => { if (event.target === event.currentTarget && !busy) setShowForm(false) }}><section className="management-modal" role="dialog" aria-modal="true" aria-labelledby="scenario-form-title"><div className="management-modal-head"><div><span className="management-modal-icon"><Scale size={17} /></span><div><h2 id="scenario-form-title">{editingId ? 'Editar e simular cenário' : 'Simular novo cenário'}</h2><p>A simulação usa a demanda atual do painel.</p></div></div><button className="modal-close" onClick={() => setShowForm(false)} aria-label="Fechar"><X size={17} /></button></div><form className="management-form" onSubmit={event => void save(event)}><label>Nome do cenário<input required maxLength={160} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} placeholder="Ex.: 5x2 · Operação completa" /></label><div className="management-form-grid"><label>Setor<select required value={sectorId} onChange={event => setSectorId(event.target.value)}><option value="">Selecione um setor</option>{sectors.map(sector => <option key={sector.id} value={sector.id}>{sector.name}</option>)}</select></label><label>Modelo de escala<select value={form.model} onChange={event => setForm({ ...form, model: event.target.value as WorkModel })}>{modelOptions.map(model => <option key={model.id} value={model.id}>{model.name} · {model.hours}h/sem.</option>)}</select></label></div><label className="management-check"><input type="checkbox" checked={form.isBaseline} onChange={event => setForm({ ...form, isBaseline: event.target.checked })} /> Marcar como cenário base da empresa</label>{error && <div className="management-error" role="alert">{error}</div>}<div className="management-modal-actions"><button type="button" className="button button-soft" onClick={() => setShowForm(false)}>Cancelar</button><button type="submit" className="button button-primary" disabled={busy || sectors.length === 0}>{busy ? 'Simulando e salvando…' : editingId ? 'Atualizar e simular' : 'Simular e salvar'}</button></div></form></section></div>}
  </div>
}
