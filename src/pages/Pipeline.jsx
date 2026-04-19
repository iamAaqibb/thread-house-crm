import { useEffect, useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { supabase } from '../lib/supabase'
import toast from 'react-hot-toast'
import { Plus, Edit2, Trash2, X } from 'lucide-react'

const STAGES = ['lead', 'contacted', 'interested', 'sample_sent', 'negotiating', 'won', 'lost']
const SERVICES = ['digitizing', 'vector_art', 'patches', 'retainer']
const stageColors = { lead: '#868e96', contacted: '#1971c2', interested: '#f59f00', sample_sent: '#9c36b5', negotiating: '#e67700', won: '#1D9E75', lost: '#e03131' }

const emptyForm = { client_id: '', title: '', value: '', stage: 'lead', probability: 20, service_type: 'digitizing', expected_close: '', notes: '', lost_reason: '' }

export default function Pipeline() {
  const { user } = useAuth()
  const [deals, setDeals] = useState([])
  const [clients, setClients] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [view, setView] = useState('kanban')

  useEffect(() => { if (user) { load(); loadClients() } }, [user])

  async function load() {
    setLoading(true)
    const { data } = await supabase.from('deals').select('*, clients(name)').eq('user_id', user.id).order('created_at', { ascending: false })
    setDeals(data || [])
    setLoading(false)
  }

  async function loadClients() {
    const { data } = await supabase.from('clients').select('id, name').eq('user_id', user.id).order('name')
    setClients(data || [])
  }

  const openAdd = (stage = 'lead') => { setEditing(null); setForm({ ...emptyForm, stage }); setModal(true) }
  const openEdit = (d) => { setEditing(d); setForm({ ...d, expected_close: d.expected_close || '', value: d.value || '' }); setModal(true) }
  const closeModal = () => { setModal(false); setEditing(null) }

  async function handleSave(e) {
    e.preventDefault()
    if (!form.title.trim()) return toast.error('Title required')
    setSaving(true)
    try {
      const payload = { ...form, user_id: user.id, value: parseFloat(form.value) || 0, probability: parseInt(form.probability) || 0, expected_close: form.expected_close || null }
      if (editing) {
        const { error } = await supabase.from('deals').update({ ...payload, updated_at: new Date().toISOString() }).eq('id', editing.id)
        if (error) throw error
        toast.success('Deal updated')
      } else {
        const { error } = await supabase.from('deals').insert(payload)
        if (error) throw error
        toast.success('Deal added')
      }
      closeModal(); load()
    } catch (err) { toast.error(err.message) } finally { setSaving(false) }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this deal?')) return
    const { error } = await supabase.from('deals').delete().eq('id', id)
    if (error) toast.error(error.message)
    else { toast.success('Deal deleted'); load() }
  }

  async function moveStage(deal, stage) {
    await supabase.from('deals').update({ stage }).eq('id', deal.id)
    load()
  }

  const byStage = (stage) => deals.filter(d => d.stage === stage)
  const totalValue = deals.filter(d => d.stage === 'won').reduce((s, d) => s + (d.value || 0), 0)
  const pipelineValue = deals.filter(d => !['won', 'lost'].includes(d.stage)).reduce((s, d) => s + (d.value || 0), 0)

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Pipeline</div>
          <div className="page-subtitle">{deals.filter(d => !['won','lost'].includes(d.stage)).length} active deals · ${pipelineValue.toLocaleString()} pipeline</div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <div style={{ display: 'flex', background: 'var(--surface2)', borderRadius: 8, padding: 2 }}>
            {['kanban','list'].map(v => <button key={v} className={`btn btn-sm ${view === v ? 'btn-secondary' : 'btn-ghost'}`} onClick={() => setView(v)} style={{ textTransform: 'capitalize' }}>{v}</button>)}
          </div>
          <button className="btn btn-primary" onClick={() => openAdd()}><Plus size={15} /> Add Deal</button>
        </div>
      </div>

      <div className="metrics-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 20 }}>
        {[
          { label: 'Total Deals', value: deals.length },
          { label: 'Active Deals', value: deals.filter(d => !['won','lost'].includes(d.stage)).length },
          { label: 'Won Revenue', value: `$${totalValue.toLocaleString()}` },
          { label: 'Pipeline Value', value: `$${pipelineValue.toLocaleString()}` },
        ].map(({ label, value }) => (
          <div key={label} className="metric-card"><div className="metric-label">{label}</div><div className="metric-value">{value}</div></div>
        ))}
      </div>

      {loading ? <div style={{ padding: 60, textAlign: 'center' }}><div className="spinner" style={{ margin: 'auto' }}></div></div>
        : view === 'kanban' ? (
          <div style={{ display: 'flex', gap: 12, overflowX: 'auto', paddingBottom: 16 }}>
            {STAGES.map(stage => (
              <div key={stage} style={{ minWidth: 220, width: 220, flex: '0 0 220px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, padding: '0 2px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: stageColors[stage] }}></div>
                    <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text2)', textTransform: 'capitalize' }}>{stage.replace('_', ' ')}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 11, color: 'var(--text3)' }}>{byStage(stage).length}</span>
                    <button className="btn btn-ghost btn-icon btn-sm" onClick={() => openAdd(stage)} style={{ padding: '3px 4px' }}><Plus size={12} /></button>
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {byStage(stage).map(d => (
                    <div key={d.id} className="card" style={{ padding: 12, cursor: 'pointer' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
                        <div style={{ fontSize: 13, fontWeight: 500, flex: 1 }}>{d.title}</div>
                        <div style={{ display: 'flex', gap: 2, flexShrink: 0, marginLeft: 4 }}>
                          <button className="btn btn-ghost btn-icon btn-sm" onClick={() => openEdit(d)} style={{ padding: '2px 3px' }}><Edit2 size={11} /></button>
                          <button className="btn btn-ghost btn-icon btn-sm" onClick={() => handleDelete(d.id)} style={{ padding: '2px 3px', color: 'var(--danger)' }}><Trash2 size={11} /></button>
                        </div>
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 6 }}>{d.clients?.name || 'No client'}</div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>${(d.value || 0).toLocaleString()}</span>
                        <span className={`pill ${d.stage === 'won' ? 'pill-green' : d.stage === 'lost' ? 'pill-red' : 'pill-gray'}`} style={{ fontSize: 10 }}>{d.probability}%</span>
                      </div>
                      {stage !== 'won' && stage !== 'lost' && (
                        <select style={{ width: '100%', marginTop: 8, fontSize: 11, padding: '3px 6px', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--text2)', background: 'var(--bg)', cursor: 'pointer' }} value={stage} onChange={e => moveStage(d, e.target.value)}>
                          {STAGES.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                        </select>
                      )}
                    </div>
                  ))}
                  {byStage(stage).length === 0 && (
                    <div style={{ border: '1px dashed var(--border2)', borderRadius: 8, padding: '16px 12px', textAlign: 'center', color: 'var(--text3)', fontSize: 12, cursor: 'pointer' }} onClick={() => openAdd(stage)}>+ Add deal</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="card">
            <div className="table-wrap">
              <table>
                <thead><tr><th>Title</th><th>Client</th><th>Service</th><th>Value</th><th>Stage</th><th>Probability</th><th>Close Date</th><th></th></tr></thead>
                <tbody>
                  {deals.map(d => (
                    <tr key={d.id}>
                      <td className="font-medium">{d.title}</td>
                      <td>{d.clients?.name || '—'}</td>
                      <td><span className="pill pill-gray">{d.service_type?.replace('_', ' ')}</span></td>
                      <td className="font-medium">${(d.value || 0).toLocaleString()}</td>
                      <td><span className="pill" style={{ background: stageColors[d.stage] + '22', color: stageColors[d.stage] }}>{d.stage?.replace('_', ' ')}</span></td>
                      <td>{d.probability}%</td>
                      <td className="text-muted text-sm">{d.expected_close ? new Date(d.expected_close).toLocaleDateString() : '—'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button className="btn btn-ghost btn-icon btn-sm" onClick={() => openEdit(d)}><Edit2 size={13} /></button>
                          <button className="btn btn-ghost btn-icon btn-sm" onClick={() => handleDelete(d.id)} style={{ color: 'var(--danger)' }}><Trash2 size={13} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

      {modal && (
        <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && closeModal()}>
          <div className="modal">
            <div className="modal-header">
              <div className="modal-title">{editing ? 'Edit Deal' : 'Add Deal'}</div>
              <button className="btn btn-ghost btn-icon" onClick={closeModal}><X size={16} /></button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="form-group"><label className="form-label">Deal Title *</label><input className="form-control" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="e.g. Retainer — Acme Apparel" /></div>
                <div className="form-row form-row-2">
                  <div className="form-group">
                    <label className="form-label">Client</label>
                    <select className="form-control" value={form.client_id} onChange={e => setForm(f => ({ ...f, client_id: e.target.value }))}>
                      <option value="">No client</option>
                      {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Service</label>
                    <select className="form-control" value={form.service_type} onChange={e => setForm(f => ({ ...f, service_type: e.target.value }))}>
                      {SERVICES.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                    </select>
                  </div>
                </div>
                <div className="form-row form-row-3">
                  <div className="form-group"><label className="form-label">Value ($)</label><input className="form-control" type="number" min="0" value={form.value} onChange={e => setForm(f => ({ ...f, value: e.target.value }))} placeholder="500" /></div>
                  <div className="form-group"><label className="form-label">Stage</label><select className="form-control" value={form.stage} onChange={e => setForm(f => ({ ...f, stage: e.target.value }))}>{STAGES.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</select></div>
                  <div className="form-group"><label className="form-label">Probability %</label><input className="form-control" type="number" min="0" max="100" value={form.probability} onChange={e => setForm(f => ({ ...f, probability: e.target.value }))} /></div>
                </div>
                <div className="form-row form-row-2">
                  <div className="form-group"><label className="form-label">Expected Close</label><input className="form-control" type="date" value={form.expected_close} onChange={e => setForm(f => ({ ...f, expected_close: e.target.value }))} /></div>
                  {form.stage === 'lost' && <div className="form-group"><label className="form-label">Lost Reason</label><input className="form-control" value={form.lost_reason} onChange={e => setForm(f => ({ ...f, lost_reason: e.target.value }))} placeholder="Price, timing, competitor..." /></div>}
                </div>
                <div className="form-group"><label className="form-label">Notes</label><textarea className="form-control" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} /></div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? <span className="spinner" style={{ borderTopColor: 'white', width: 14, height: 14 }}></span> : editing ? 'Save' : 'Add Deal'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
