import { useEffect, useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { supabase } from '../lib/supabase'
import toast from 'react-hot-toast'
import { Plus, Search, Edit2, Trash2, X } from 'lucide-react'

const MARKETS = ['US', 'UK', 'AU']
const SOURCES = ['cold_email', 'referral', 'etsy', 'reddit', 'direct']
const STATUSES = ['active', 'inactive', 'lead']

const empty = { name: '', company: '', email: '', phone: '', country: '', market: 'US', source: 'cold_email', status: 'active', notes: '' }

export default function Clients() {
  const { user } = useAuth()
  const [clients, setClients] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterMarket, setFilterMarket] = useState('')
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(empty)
  const [saving, setSaving] = useState(false)

  useEffect(() => { if (user) load() }, [user])

  async function load() {
    setLoading(true)
    const { data } = await supabase.from('clients').select('*').eq('user_id', user.id).order('created_at', { ascending: false })
    setClients(data || [])
    setLoading(false)
  }

  const openAdd = () => { setEditing(null); setForm(empty); setModal(true) }
  const openEdit = (c) => { setEditing(c); setForm({ ...c }); setModal(true) }
  const closeModal = () => { setModal(false); setEditing(null) }

  async function handleSave(e) {
    e.preventDefault()
    if (!form.name.trim()) return toast.error('Name is required')
    setSaving(true)
    try {
      if (editing) {
        const { error } = await supabase.from('clients').update({ ...form, updated_at: new Date().toISOString() }).eq('id', editing.id)
        if (error) throw error
        toast.success('Client updated')
      } else {
        const { error } = await supabase.from('clients').insert({ ...form, user_id: user.id })
        if (error) throw error
        toast.success('Client added')
      }
      closeModal(); load()
    } catch (err) { toast.error(err.message) } finally { setSaving(false) }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this client?')) return
    const { error } = await supabase.from('clients').delete().eq('id', id)
    if (error) toast.error(error.message)
    else { toast.success('Client deleted'); load() }
  }

  const filtered = clients.filter(c => {
    const q = search.toLowerCase()
    const match = !q || c.name?.toLowerCase().includes(q) || c.company?.toLowerCase().includes(q) || c.email?.toLowerCase().includes(q)
    return match && (!filterMarket || c.market === filterMarket)
  })

  const statusPill = (s) => {
    const map = { active: 'pill-green', inactive: 'pill-gray', lead: 'pill-blue' }
    return <span className={`pill ${map[s] || 'pill-gray'}`}>{s}</span>
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Clients</div>
          <div className="page-subtitle">{clients.length} total clients</div>
        </div>
        <button className="btn btn-primary" onClick={openAdd}><Plus size={15} /> Add Client</button>
      </div>

      <div className="filters-row">
        <div className="search-bar">
          <Search size={14} color="var(--text3)" />
          <input placeholder="Search clients..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="form-control" style={{ width: 120 }} value={filterMarket} onChange={e => setFilterMarket(e.target.value)}>
          <option value="">All Markets</option>
          {MARKETS.map(m => <option key={m}>{m}</option>)}
        </select>
      </div>

      <div className="card">
        <div className="table-wrap">
          {loading ? <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" style={{ margin: 'auto' }}></div></div>
            : filtered.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-title">No clients found</div>
                <div className="empty-state-text">{search ? 'Try a different search' : 'Add your first client'}</div>
                {!search && <button className="btn btn-primary" onClick={openAdd}><Plus size={15} /> Add Client</button>}
              </div>
            ) : (
              <table>
                <thead><tr><th>Name</th><th>Company</th><th>Email</th><th>Market</th><th>Source</th><th>Status</th><th>Spent</th><th></th></tr></thead>
                <tbody>
                  {filtered.map(c => (
                    <tr key={c.id}>
                      <td><div className="font-medium">{c.name}</div></td>
                      <td>{c.company || '—'}</td>
                      <td><a href={`mailto:${c.email}`} style={{ color: 'var(--primary)' }}>{c.email || '—'}</a></td>
                      <td><span className="pill pill-blue">{c.market}</span></td>
                      <td className="text-muted" style={{ textTransform: 'capitalize' }}>{c.source?.replace('_', ' ')}</td>
                      <td>{statusPill(c.status)}</td>
                      <td className="font-medium">${(c.total_spent || 0).toFixed(2)}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button className="btn btn-ghost btn-icon btn-sm" onClick={() => openEdit(c)}><Edit2 size={13} /></button>
                          <button className="btn btn-ghost btn-icon btn-sm" onClick={() => handleDelete(c.id)} style={{ color: 'var(--danger)' }}><Trash2 size={13} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
        </div>
      </div>

      {modal && (
        <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && closeModal()}>
          <div className="modal">
            <div className="modal-header">
              <div className="modal-title">{editing ? 'Edit Client' : 'Add Client'}</div>
              <button className="btn btn-ghost btn-icon" onClick={closeModal}><X size={16} /></button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="form-row form-row-2">
                  <div className="form-group">
                    <label className="form-label">Full Name *</label>
                    <input className="form-control" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="John Smith" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Company</label>
                    <input className="form-control" value={form.company} onChange={e => setForm(f => ({ ...f, company: e.target.value }))} placeholder="Acme Apparel" />
                  </div>
                </div>
                <div className="form-row form-row-2">
                  <div className="form-group">
                    <label className="form-label">Email</label>
                    <input className="form-control" type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="john@example.com" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Phone</label>
                    <input className="form-control" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="+1 555 0000" />
                  </div>
                </div>
                <div className="form-row form-row-3">
                  <div className="form-group">
                    <label className="form-label">Market</label>
                    <select className="form-control" value={form.market} onChange={e => setForm(f => ({ ...f, market: e.target.value }))}>
                      {MARKETS.map(m => <option key={m}>{m}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Source</label>
                    <select className="form-control" value={form.source} onChange={e => setForm(f => ({ ...f, source: e.target.value }))}>
                      {SOURCES.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Status</label>
                    <select className="form-control" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                      {STATUSES.map(s => <option key={s}>{s}</option>)}
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Notes</label>
                  <textarea className="form-control" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Any notes about this client..." />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? <span className="spinner" style={{ borderTopColor: 'white', width: 14, height: 14 }}></span> : editing ? 'Save Changes' : 'Add Client'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
