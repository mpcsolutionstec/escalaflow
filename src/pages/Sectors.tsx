import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Building2, Clock3, Pencil, Plus, Trash2, X } from 'lucide-react'
import { createSector, deleteSector, listSectors, updateSector } from '../lib/supabase'
import type { SectorRecord } from '../lib/supabase'
import { useModalNotice } from '../components/ui/ModalNoticeProvider'

interface Props { organizationId: string }
interface ShiftInput { id: string; name: string; startTime: string; endTime: string; durationHours: number }
const defaults: ShiftInput[] = [{ id: 'manha', name: 'Manhã', startTime: '06:00', endTime: '14:00', durationHours: 8 }, { id: 'tarde', name: 'Tarde', startTime: '14:00', endTime: '22:00', durationHours: 8 }]
function readShifts(value: unknown): ShiftInput[] {
  if (!Array.isArray(value)) return defaults
  const parsed = value.filter((shift): shift is ShiftInput => Boolean(shift && typeof shift === 'object' && 'id' in shift && 'name' in shift && 'startTime' in shift && 'endTime' in shift && 'durationHours' in shift))
  return parsed.length ? parsed : defaults
}

export function Sectors({ organizationId }: Props) {
  const { confirm } = useModalNotice()
  const [rows, setRows] = useState<SectorRecord[]>([])
  const [form, setForm] = useState({ name: '', description: '' })
  const [shiftForm, setShiftForm] = useState<ShiftInput[]>(defaults)
  const [editing, setEditing] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const refresh = async () => { setLoading(true); try { setRows(await listSectors(organizationId)); setError('') } catch (caught) { setError(caught instanceof Error ? caught.message : 'Não foi possível carregar os setores.') } finally { setLoading(false) } }
  useEffect(() => { void refresh() }, [organizationId])
  const openNew = () => { setEditing(null); setForm({ name: '', description: '' }); setShiftForm(defaults.map(item => ({ ...item }))); setError(''); setShowForm(true) }
  const openEdit = (sector: SectorRecord) => { setEditing(sector.id); setForm({ name: sector.name, description: sector.description ?? '' }); setShiftForm(readShifts(sector.default_shifts_json)); setError(''); setShowForm(true) }
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError('')
    try {
      if (editing) await updateSector(editing, { ...form, shifts: shiftForm })
      else await createSector({ organizationId, ...form, shifts: shiftForm })
      setShowForm(false); await refresh()
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Não foi possível salvar o setor.') }
    finally { setBusy(false) }
  }
  const remove = async (sector: SectorRecord) => {
    const accepted = await confirm({ title: `Excluir o setor “${sector.name}”?`, message: 'Colaboradores ficarão sem setor e os cenários vinculados também serão removidos. Esta ação não pode ser desfeita.', tone: 'danger', confirmLabel: 'Excluir setor' })
    if (!accepted) return
    try { await deleteSector(sector.id); setRows(current => current.filter(row => row.id !== sector.id)) }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Não foi possível excluir o setor.') }
  }

  return <div className="management-page"><div className="page-title-row"><div><p className="eyebrow">ESTRUTURA OPERACIONAL</p><h1>Setores</h1><p className="subtle">Organize os cargos por área e configure os turnos de cada setor.</p></div><button className="button button-primary" onClick={openNew}><Plus size={16} /> Novo setor</button></div>
    {error && !showForm && <div className="management-error" role="alert">{error}</div>}
    {loading ? <section className="panel management-empty">Carregando setores…</section> : rows.length ? <div className="sector-grid">{rows.map(sector => { const sectorShifts = readShifts(sector.default_shifts_json); return <article className="panel sector-card" key={sector.id}><div className="sector-card-head"><span className="sector-icon"><Building2 size={17} /></span><div className="management-actions"><button className="icon-button" aria-label={`Editar ${sector.name}`} onClick={() => openEdit(sector)}><Pencil size={14} /></button><button className="icon-button danger-action" aria-label={`Excluir ${sector.name}`} onClick={() => void remove(sector)}><Trash2 size={14} /></button></div></div><h2>{sector.name}</h2><p>{sector.description || 'Sem descrição cadastrada.'}</p><div className="sector-shift-title"><Clock3 size={13} /> Turnos padrão</div><div className="sector-shifts">{sectorShifts.map(shift => <span key={shift.id}><strong>{shift.name}</strong><small>{shift.startTime}–{shift.endTime}</small></span>)}</div></article> })}</div> : <section className="panel management-empty"><span className="empty-icon"><Building2 size={20} /></span><strong>Nenhum setor cadastrado</strong><span>Crie setores como Caixa, Atendimento ou Estoque.</span></section>}
    {showForm && <div className="modal-scrim" onMouseDown={event => { if (event.target === event.currentTarget && !busy) setShowForm(false) }}><section className="management-modal" role="dialog" aria-modal="true" aria-labelledby="sector-form-title"><div className="management-modal-head"><div><span className="management-modal-icon"><Building2 size={17} /></span><div><h2 id="sector-form-title">{editing ? 'Editar setor' : 'Novo setor'}</h2><p>Setor, descrição e turnos padrão.</p></div></div><button className="modal-close" onClick={() => setShowForm(false)} aria-label="Fechar"><X size={17} /></button></div>
      <form className="management-form" onSubmit={event => void submit(event)}><label>Nome do setor<input required maxLength={120} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} placeholder="Ex.: Frente de loja" /></label><label>Descrição<textarea rows={2} value={form.description} onChange={event => setForm({ ...form, description: event.target.value })} placeholder="Responsabilidades da equipe neste setor" /></label><div className="sector-shift-editor"><div className="sector-shift-title"><Clock3 size={13} /> Turnos padrão</div>{shiftForm.map((shift, index) => <div className="shift-edit-row" key={shift.id}><input aria-label={`Nome do turno ${index + 1}`} value={shift.name} onChange={event => setShiftForm(current => current.map((item, i) => i === index ? { ...item, name: event.target.value } : item))} placeholder="Turno" /><input aria-label="Início do turno" type="time" value={shift.startTime} onChange={event => setShiftForm(current => current.map((item, i) => i === index ? { ...item, startTime: event.target.value } : item))} /><input aria-label="Fim do turno" type="time" value={shift.endTime} onChange={event => setShiftForm(current => current.map((item, i) => i === index ? { ...item, endTime: event.target.value } : item))} /><input aria-label="Duração do turno em horas" type="number" min="1" max="24" step="0.5" value={shift.durationHours} onChange={event => setShiftForm(current => current.map((item, i) => i === index ? { ...item, durationHours: Number(event.target.value) } : item))} /></div>)}</div>{error && <div className="management-error" role="alert">{error}</div>}<div className="management-modal-actions"><button type="button" className="button button-soft" onClick={() => setShowForm(false)}>Cancelar</button><button type="submit" className="button button-primary" disabled={busy}>{busy ? 'Salvando…' : editing ? 'Salvar alterações' : 'Cadastrar setor'}</button></div></form>
    </section></div>}
  </div>
}
