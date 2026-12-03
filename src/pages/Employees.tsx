import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Clock3, Pencil, Plus, Search, Trash2, UserRound, X } from 'lucide-react'
import {
  createPreferredShift, deleteEmployee, deletePreferredShift, listEmployees, listPreferredShifts,
  listSectors, saveEmployee, updatePreferredShift,
} from '../lib/supabase'
import type { EmployeeRecord, PreferredShiftRecord, SectorRecord } from '../lib/supabase'
import { useModalNotice } from '../components/ui/ModalNoticeProvider'

interface Props { organizationId: string }
type EmployeeForm = {
  full_name: string; role_title: string; sector_id: string; weekly_hours_contract: string
  work_days_per_week: string; monthly_salary: string; preferred_shift_uuid: string; is_active: boolean
}
type ShiftForm = { name: string; start_time: string; end_time: string; duration_hours: string; is_active: boolean }
const blankEmployee: EmployeeForm = {
  full_name: '', role_title: '', sector_id: '', weekly_hours_contract: '40', work_days_per_week: '5',
  monthly_salary: '', preferred_shift_uuid: '', is_active: true,
}
const blankShift: ShiftForm = { name: '', start_time: '06:00', end_time: '14:00', duration_hours: '8', is_active: true }
const money = (value: number | null) => value == null ? '—' : value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const timeLabel = (value: string) => value.slice(0, 5)

export function Employees({ organizationId }: Props) {
  const { confirm } = useModalNotice()
  const [rows, setRows] = useState<EmployeeRecord[]>([])
  const [sectors, setSectors] = useState<SectorRecord[]>([])
  const [preferredShifts, setPreferredShifts] = useState<PreferredShiftRecord[]>([])
  const [form, setForm] = useState<EmployeeForm>(blankEmployee)
  const [shiftForm, setShiftForm] = useState<ShiftForm>(blankShift)
  const [editing, setEditing] = useState<string | null>(null)
  const [editingShift, setEditingShift] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [showShiftForm, setShowShiftForm] = useState(false)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [shiftCatalogReady, setShiftCatalogReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [shiftError, setShiftError] = useState('')

  const refresh = async () => {
    setLoading(true)
    try {
      const [employees, availableSectors] = await Promise.all([listEmployees(organizationId), listSectors(organizationId)])
      setRows(employees); setSectors(availableSectors); setError('')
      try {
        setPreferredShifts(await listPreferredShifts(organizationId, true)); setShiftCatalogReady(true); setShiftError('')
      } catch {
        setPreferredShifts([]); setShiftCatalogReady(false)
        setShiftError('Aplique a migração add_organization_preferred_shifts no Supabase para habilitar o catálogo de turnos.')
      }
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Não foi possível carregar a equipe e os turnos.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void refresh() }, [organizationId])

  const openNew = () => { setEditing(null); setForm(blankEmployee); setShowForm(true); setError('') }
  const openEdit = (employee: EmployeeRecord) => {
    setEditing(employee.id)
    setForm({ full_name: employee.full_name, role_title: employee.role_title ?? '', sector_id: employee.sector_id ?? '', weekly_hours_contract: String(employee.weekly_hours_contract), work_days_per_week: String(employee.work_days_per_week), monthly_salary: employee.monthly_salary == null ? '' : String(employee.monthly_salary), preferred_shift_uuid: employee.preferred_shift_uuid ?? '', is_active: employee.is_active })
    setShowForm(true); setError('')
  }
  const submitEmployee = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError('')
    try {
      await saveEmployee({
        id: editing ?? undefined, organization_id: organizationId, sector_id: form.sector_id || null,
        full_name: form.full_name.trim(), role_title: form.role_title.trim() || null,
        weekly_hours_contract: Number(form.weekly_hours_contract), work_days_per_week: Number(form.work_days_per_week),
        monthly_salary: form.monthly_salary ? Number(form.monthly_salary) : null,
        preferred_shift_id: null, ...(shiftCatalogReady ? { preferred_shift_uuid: form.preferred_shift_uuid || null } : {}), is_active: form.is_active,
      })
      setShowForm(false); setForm(blankEmployee); setEditing(null); await refresh()
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Não foi possível salvar o colaborador.') }
    finally { setBusy(false) }
  }
  const removeEmployee = async (employee: EmployeeRecord) => {
    const accepted = await confirm({ title: 'Excluir colaborador?', message: `${employee.full_name} será removido da equipe. Esta ação não pode ser desfeita.`, tone: 'danger', confirmLabel: 'Excluir colaborador' })
    if (!accepted) return
    try { await deleteEmployee(employee.id); setRows(current => current.filter(row => row.id !== employee.id)) }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Não foi possível excluir o colaborador.') }
  }
  const openNewShift = () => { setEditingShift(null); setShiftForm(blankShift); setShowShiftForm(true); setShiftError('') }
  const openEditShift = (shift: PreferredShiftRecord) => {
    setEditingShift(shift.id)
    setShiftForm({ name: shift.name, start_time: timeLabel(shift.start_time), end_time: timeLabel(shift.end_time), duration_hours: String(shift.duration_hours), is_active: shift.is_active })
    setShowShiftForm(true); setShiftError('')
  }
  const submitShift = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setShiftError('')
    try {
      const values = { name: shiftForm.name.trim(), startTime: shiftForm.start_time, endTime: shiftForm.end_time, durationHours: Number(shiftForm.duration_hours) }
      if (editingShift) await updatePreferredShift(editingShift, { ...values, isActive: shiftForm.is_active })
      else await createPreferredShift({ organizationId, ...values })
      await refresh(); setShowShiftForm(false); setEditingShift(null)
    } catch (caught) { setShiftError(caught instanceof Error ? caught.message : 'Não foi possível salvar o turno.') }
    finally { setBusy(false) }
  }
  const removeShift = async (shift: PreferredShiftRecord) => {
    const accepted = await confirm({ title: `Excluir o turno “${shift.name}”?`, message: 'A preferência será removida dos colaboradores que usam este turno. Esta ação não pode ser desfeita.', tone: 'danger', confirmLabel: 'Excluir turno' })
    if (!accepted) return
    try { await deletePreferredShift(shift.id); await refresh() }
    catch (caught) { setShiftError(caught instanceof Error ? caught.message : 'Não foi possível excluir o turno.') }
  }
  const filtered = rows.filter(row => `${row.full_name} ${row.role_title ?? ''}`.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')))

  return <div className="management-page">
    <div className="page-title-row"><div><p className="eyebrow">GESTÃO DA EQUIPE</p><h1>Equipe</h1><p className="subtle">Cadastre colaboradores e configure os turnos preferenciais da empresa.</p></div><button className="button button-primary" onClick={openNew}><Plus size={16} /> Novo colaborador</button></div>

    <section className="panel preferred-shifts-panel">
      <div className="management-toolbar"><div><h2>Turnos preferenciais</h2><p className="subtle">Cadastre opções para o combo de preferência no formulário do colaborador.</p></div><button className="button button-outline preferred-shift-add" onClick={openNewShift} disabled={!shiftCatalogReady}><Plus size={14} /> Novo turno</button></div>
      {shiftError && !showShiftForm && <div className="management-error" role="status">{shiftError}</div>}
      {loading ? <p className="subtle">Carregando turnos…</p> : preferredShifts.length ? <div className="preferred-shift-list">{preferredShifts.map(shift => <article className={`preferred-shift-item ${shift.is_active ? '' : 'preferred-shift-disabled'}`} key={shift.id}><span className="preferred-shift-icon"><Clock3 size={15} /></span><div className="preferred-shift-info"><strong>{shift.name}</strong><span>{timeLabel(shift.start_time)}–{timeLabel(shift.end_time)} · {Number(shift.duration_hours)}h</span></div><span className={`status-pill ${shift.is_active ? 'status-active' : 'status-inactive'}`}>{shift.is_active ? 'Ativo' : 'Inativo'}</span><button className="icon-button" aria-label={`Editar turno ${shift.name}`} onClick={() => openEditShift(shift)}><Pencil size={14} /></button><button className="icon-button danger-action" aria-label={`Excluir turno ${shift.name}`} onClick={() => void removeShift(shift)}><Trash2 size={14} /></button></article>)}</div> : shiftCatalogReady ? <div className="preferred-shift-empty">Nenhum turno cadastrado. Crie um turno para disponibilizá-lo no cadastro de colaboradores.</div> : null}
    </section>

    <section className="panel management-list"><div className="management-toolbar"><div><h2>Equipe cadastrada</h2><p className="subtle">{rows.length} {rows.length === 1 ? 'colaborador' : 'colaboradores'} nesta empresa</p></div><label className="management-search"><Search size={15} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar colaborador" /></label></div>
      {error && !showForm && <div className="management-error" role="alert">{error}</div>}
      {loading ? <div className="management-empty">Carregando equipe…</div> : filtered.length ? <div className="management-table-wrap"><table className="management-table"><thead><tr><th>Colaborador</th><th>Setor</th><th>Jornada</th><th>Turno preferencial</th><th>Salário mensal</th><th>Status</th><th /></tr></thead><tbody>{filtered.map(employee => <tr key={employee.id}><td><strong>{employee.full_name}</strong><small>{employee.role_title || 'Cargo não informado'}</small></td><td>{sectors.find(sector => sector.id === employee.sector_id)?.name ?? 'Sem setor'}</td><td>{employee.work_days_per_week} dias · {Number(employee.weekly_hours_contract)}h/sem.</td><td>{preferredShifts.find(shift => shift.id === employee.preferred_shift_uuid)?.name ?? 'Sem preferência'}</td><td>{money(employee.monthly_salary)}</td><td><span className={`status-pill ${employee.is_active ? 'status-active' : 'status-inactive'}`}>{employee.is_active ? 'Ativo' : 'Inativo'}</span></td><td className="management-actions"><button className="icon-button" aria-label={`Editar ${employee.full_name}`} onClick={() => openEdit(employee)}><Pencil size={14} /></button><button className="icon-button danger-action" aria-label={`Excluir ${employee.full_name}`} onClick={() => void removeEmployee(employee)}><Trash2 size={14} /></button></td></tr>)}</tbody></table></div> : <div className="management-empty"><span className="empty-icon"><UserRound size={20} /></span><strong>{search ? 'Nenhum colaborador encontrado' : 'Sua equipe começa aqui'}</strong><span>{search ? 'Revise o termo buscado.' : 'Cadastre os colaboradores para acompanhar a equipe real.'}</span></div>}
    </section>

    {showForm && <div className="modal-scrim" onMouseDown={event => { if (event.target === event.currentTarget && !busy) setShowForm(false) }}><section className="management-modal" role="dialog" aria-modal="true" aria-labelledby="employee-form-title"><div className="management-modal-head"><div><span className="management-modal-icon"><UserRound size={17} /></span><div><h2 id="employee-form-title">{editing ? 'Editar colaborador' : 'Novo colaborador'}</h2><p>Dados conforme o contrato de trabalho.</p></div></div><button className="modal-close" onClick={() => setShowForm(false)} aria-label="Fechar"><X size={17} /></button></div>
      <form className="management-form" onSubmit={event => void submitEmployee(event)}><label>Nome completo<input required maxLength={160} value={form.full_name} onChange={event => setForm({ ...form, full_name: event.target.value })} placeholder="Nome do colaborador" /></label><div className="management-form-grid"><label>Cargo / função<input value={form.role_title} onChange={event => setForm({ ...form, role_title: event.target.value })} placeholder="Ex.: Operador de caixa" /></label><label>Setor<select value={form.sector_id} onChange={event => setForm({ ...form, sector_id: event.target.value })}><option value="">Sem setor</option>{sectors.map(sector => <option key={sector.id} value={sector.id}>{sector.name}</option>)}</select></label><label>Horas semanais<input required type="number" min="1" max="168" step="0.5" value={form.weekly_hours_contract} onChange={event => setForm({ ...form, weekly_hours_contract: event.target.value })} /></label><label>Dias de trabalho / semana<input required type="number" min="1" max="7" value={form.work_days_per_week} onChange={event => setForm({ ...form, work_days_per_week: event.target.value })} /></label><label>Salário mensal (R$)<input type="number" min="0" step="0.01" value={form.monthly_salary} onChange={event => setForm({ ...form, monthly_salary: event.target.value })} placeholder="Opcional" /></label><label>Turno preferencial<select disabled={!shiftCatalogReady} value={form.preferred_shift_uuid} onChange={event => setForm({ ...form, preferred_shift_uuid: event.target.value })}><option value="">Sem preferência</option>{preferredShifts.filter(shift => shift.is_active || form.preferred_shift_uuid === shift.id).map(shift => <option key={shift.id} value={shift.id} disabled={!shift.is_active}>{shift.name} ({timeLabel(shift.start_time)}–{timeLabel(shift.end_time)}){shift.is_active ? '' : ' · inativo'}</option>)}</select>{!preferredShifts.some(shift => shift.is_active) && <small>Cadastre um turno preferencial acima para habilitar esta lista.</small>}</label></div><label className="management-check"><input type="checkbox" checked={form.is_active} onChange={event => setForm({ ...form, is_active: event.target.checked })} /> Colaborador ativo</label>{error && showForm && <div className="management-error" role="alert">{error}</div>}<div className="management-modal-actions"><button type="button" className="button button-soft" onClick={() => setShowForm(false)}>Cancelar</button><button type="submit" className="button button-primary" disabled={busy}>{busy ? 'Salvando…' : editing ? 'Salvar alterações' : 'Cadastrar colaborador'}</button></div></form>
    </section></div>}

    {showShiftForm && <div className="modal-scrim" onMouseDown={event => { if (event.target === event.currentTarget && !busy) setShowShiftForm(false) }}><section className="management-modal" role="dialog" aria-modal="true" aria-labelledby="preferred-shift-title"><div className="management-modal-head"><div><span className="management-modal-icon"><Clock3 size={17} /></span><div><h2 id="preferred-shift-title">{editingShift ? 'Editar turno preferencial' : 'Novo turno preferencial'}</h2><p>Esta opção aparecerá no cadastro de colaboradores.</p></div></div><button className="modal-close" onClick={() => setShowShiftForm(false)} aria-label="Fechar"><X size={17} /></button></div><form className="management-form" onSubmit={event => void submitShift(event)}><label>Nome do turno<input required maxLength={80} value={shiftForm.name} onChange={event => setShiftForm({ ...shiftForm, name: event.target.value })} placeholder="Ex.: Manhã" /></label><div className="management-form-grid"><label>Horário de início<input required type="time" value={shiftForm.start_time} onChange={event => setShiftForm({ ...shiftForm, start_time: event.target.value })} /></label><label>Horário de término<input required type="time" value={shiftForm.end_time} onChange={event => setShiftForm({ ...shiftForm, end_time: event.target.value })} /></label><label>Duração (horas)<input required type="number" min="0.5" max="24" step="0.5" value={shiftForm.duration_hours} onChange={event => setShiftForm({ ...shiftForm, duration_hours: event.target.value })} /></label></div>{editingShift && <label className="management-check"><input type="checkbox" checked={shiftForm.is_active} onChange={event => setShiftForm({ ...shiftForm, is_active: event.target.checked })} /> Disponível no cadastro de colaboradores</label>}{shiftError && <div className="management-error" role="alert">{shiftError}</div>}<div className="management-modal-actions"><button type="button" className="button button-soft" onClick={() => setShowShiftForm(false)}>Cancelar</button><button type="submit" className="button button-primary" disabled={busy}>{busy ? 'Salvando…' : editingShift ? 'Salvar alterações' : 'Cadastrar turno'}</button></div></form></section></div>}
  </div>
}
