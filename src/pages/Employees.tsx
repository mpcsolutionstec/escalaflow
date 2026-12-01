import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Pencil, Plus, Search, Trash2, UserRound, X } from 'lucide-react'
import { deleteEmployee, listEmployees, listSectors, saveEmployee } from '../lib/supabase'
import type { EmployeeRecord, SectorRecord } from '../lib/supabase'
import { shifts } from '../store/useSimulationStore'

interface Props { organizationId: string }
type FormState = { full_name: string; role_title: string; sector_id: string; weekly_hours_contract: string; work_days_per_week: string; monthly_salary: string; preferred_shift_id: string; is_active: boolean }
const blank: FormState = { full_name: '', role_title: '', sector_id: '', weekly_hours_contract: '40', work_days_per_week: '5', monthly_salary: '', preferred_shift_id: '', is_active: true }
const money = (value: number | null) => value == null ? '—' : value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export function Employees({ organizationId }: Props) {
  const [rows, setRows] = useState<EmployeeRecord[]>([])
  const [sectors, setSectors] = useState<SectorRecord[]>([])
  const [form, setForm] = useState<FormState>(blank)
  const [editing, setEditing] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const refresh = async () => {
    setLoading(true)
    try { const [employees, availableSectors] = await Promise.all([listEmployees(organizationId), listSectors(organizationId)]); setRows(employees); setSectors(availableSectors); setError('') }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Não foi possível carregar a equipe.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void refresh() }, [organizationId])

  const openNew = () => { setEditing(null); setForm(blank); setShowForm(true); setError('') }
  const openEdit = (employee: EmployeeRecord) => { setEditing(employee.id); setForm({ full_name: employee.full_name, role_title: employee.role_title ?? '', sector_id: employee.sector_id ?? '', weekly_hours_contract: String(employee.weekly_hours_contract), work_days_per_week: String(employee.work_days_per_week), monthly_salary: employee.monthly_salary == null ? '' : String(employee.monthly_salary), preferred_shift_id: employee.preferred_shift_id ?? '', is_active: employee.is_active }); setShowForm(true); setError('') }
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError('')
    try {
      await saveEmployee({ id: editing ?? undefined, organization_id: organizationId, sector_id: form.sector_id || null, full_name: form.full_name.trim(), role_title: form.role_title.trim() || null, weekly_hours_contract: Number(form.weekly_hours_contract), work_days_per_week: Number(form.work_days_per_week), monthly_salary: form.monthly_salary ? Number(form.monthly_salary) : null, preferred_shift_id: form.preferred_shift_id || null, is_active: form.is_active })
      setShowForm(false); setForm(blank); setEditing(null); await refresh()
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Não foi possível salvar o colaborador.') }
    finally { setBusy(false) }
  }
  const remove = async (employee: EmployeeRecord) => {
    if (!window.confirm(`Excluir ${employee.full_name} da equipe?`)) return
    try { await deleteEmployee(employee.id); setRows(current => current.filter(row => row.id !== employee.id)) }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Não foi possível excluir o colaborador.') }
  }
  const filtered = rows.filter(row => `${row.full_name} ${row.role_title ?? ''}`.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')))

  return <div className="management-page"><div className="page-title-row"><div><p className="eyebrow">GESTÃO DA EQUIPE</p><h1>Colaboradores</h1><p className="subtle">Cadastre e mantenha os dados contratuais da sua equipe.</p></div><button className="button button-primary" onClick={openNew}><Plus size={16} /> Novo colaborador</button></div>
    <section className="panel management-list"><div className="management-toolbar"><div><h2>Equipe cadastrada</h2><p className="subtle">{rows.length} {rows.length === 1 ? 'colaborador' : 'colaboradores'} nesta empresa</p></div><label className="management-search"><Search size={15} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar colaborador" /></label></div>
      {error && !showForm && <div className="management-error" role="alert">{error}</div>}{loading ? <div className="management-empty">Carregando equipe…</div> : filtered.length ? <div className="management-table-wrap"><table className="management-table"><thead><tr><th>Colaborador</th><th>Setor</th><th>Jornada</th><th>Salário mensal</th><th>Status</th><th /></tr></thead><tbody>{filtered.map(employee => <tr key={employee.id}><td><strong>{employee.full_name}</strong><small>{employee.role_title || 'Cargo não informado'}</small></td><td>{sectors.find(sector => sector.id === employee.sector_id)?.name ?? 'Sem setor'}</td><td>{employee.work_days_per_week} dias · {Number(employee.weekly_hours_contract)}h/sem.</td><td>{money(employee.monthly_salary)}</td><td><span className={`status-pill ${employee.is_active ? 'status-active' : 'status-inactive'}`}>{employee.is_active ? 'Ativo' : 'Inativo'}</span></td><td className="management-actions"><button className="icon-button" aria-label={`Editar ${employee.full_name}`} onClick={() => openEdit(employee)}><Pencil size={14} /></button><button className="icon-button danger-action" aria-label={`Excluir ${employee.full_name}`} onClick={() => void remove(employee)}><Trash2 size={14} /></button></td></tr>)}</tbody></table></div> : <div className="management-empty"><span className="empty-icon"><UserRound size={20} /></span><strong>{search ? 'Nenhum colaborador encontrado' : 'Sua equipe começa aqui'}</strong><span>{search ? 'Revise o termo buscado.' : 'Cadastre os colaboradores para acompanhar a equipe real.'}</span></div>}
    </section>
    {showForm && <div className="modal-scrim" onMouseDown={event => { if (event.target === event.currentTarget && !busy) setShowForm(false) }}><section className="management-modal" role="dialog" aria-modal="true" aria-labelledby="employee-form-title"><div className="management-modal-head"><div><span className="management-modal-icon"><UserRound size={17} /></span><div><h2 id="employee-form-title">{editing ? 'Editar colaborador' : 'Novo colaborador'}</h2><p>Dados conforme o contrato de trabalho.</p></div></div><button className="modal-close" onClick={() => setShowForm(false)} aria-label="Fechar"><X size={17} /></button></div>
      <form className="management-form" onSubmit={event => void submit(event)}><label>Nome completo<input required maxLength={160} value={form.full_name} onChange={event => setForm({ ...form, full_name: event.target.value })} placeholder="Nome do colaborador" /></label><div className="management-form-grid"><label>Cargo / função<input value={form.role_title} onChange={event => setForm({ ...form, role_title: event.target.value })} placeholder="Ex.: Operador de caixa" /></label><label>Setor<select value={form.sector_id} onChange={event => setForm({ ...form, sector_id: event.target.value })}><option value="">Sem setor</option>{sectors.map(sector => <option key={sector.id} value={sector.id}>{sector.name}</option>)}</select></label><label>Horas semanais<input required type="number" min="1" max="168" step="0.5" value={form.weekly_hours_contract} onChange={event => setForm({ ...form, weekly_hours_contract: event.target.value })} /></label><label>Dias de trabalho / semana<input required type="number" min="1" max="7" value={form.work_days_per_week} onChange={event => setForm({ ...form, work_days_per_week: event.target.value })} /></label><label>Salário mensal (R$)<input type="number" min="0" step="0.01" value={form.monthly_salary} onChange={event => setForm({ ...form, monthly_salary: event.target.value })} placeholder="Opcional" /></label><label>Turno preferencial<select value={form.preferred_shift_id} onChange={event => setForm({ ...form, preferred_shift_id: event.target.value })}><option value="">Sem preferência</option>{shifts.map(shift => <option key={shift.id} value={shift.id}>{shift.name} ({shift.hours})</option>)}</select></label></div><label className="management-check"><input type="checkbox" checked={form.is_active} onChange={event => setForm({ ...form, is_active: event.target.checked })} /> Colaborador ativo</label>{error && <div className="management-error" role="alert">{error}</div>}<div className="management-modal-actions"><button type="button" className="button button-soft" onClick={() => setShowForm(false)}>Cancelar</button><button type="submit" className="button button-primary" disabled={busy}>{busy ? 'Salvando…' : editing ? 'Salvar alterações' : 'Cadastrar colaborador'}</button></div></form>
    </section></div>}
  </div>
}
