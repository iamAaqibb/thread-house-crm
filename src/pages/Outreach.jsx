import { useEffect, useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { supabase } from '../lib/supabase'
import toast from 'react-hot-toast'
import { Plus, Search, Edit2, Trash2, X, Upload } from 'lucide-react'

const STATUSES = ['queued', 'sent', 'opened', 'replied', 'interested', 'bounced', 'unsubscribed', 'converted']
const MARKETS = ['US', 'UK', 'AU']
const statusPillClass = { queued: 'pill-gray', sent: 'pill-blue', opened: 'pill-yellow', replied: 'pill-purple', interested: 'pill-green', bounced: 'pill-red', unsubscribed: 'pill-gray', converted: 'pill-green' }

const emptyForm = { name: '', email: '', company: '', website: '', market: 'US', niche: '', sequence_step: 0, status: 'queued', notes: '' }

export default function Outreach() {
  const { user } = useAuth()
  const [contacts, setContacts] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterMarket, setFilterMarket] = useState('')
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [bulkModal, setBulkModal] = useState(false)
  const [bulkText, setBulkText] = useState('')

  useEffect(() => { if (user) load() }, [user])

  async function load() {
    setLoading(true)
    const { data } = await supabase.from('outreach_contacts').select('*').eq('user_id', user.id).order('created_at', { ascending: false })
    setContacts(data || [])
    setLoading(false)
  }

  const openAdd = () => { setEditing(null); setForm(emptyForm); setModal(true) }
  const openEdit = (c) => { setEditing(c); setForm({ ...c }); setModal(true) }
  const closeModal = () => { setModal(false); setEditing(null) }

  async function handleSave(e) {
    e.preventDefault()
    if (!form.name.trim() || !form.email.trim()) return toast.error('Name and email required')
    setSaving(true)
    try {
      if (editing) {
        const { error } = await supabase.from('outreach_contacts').update({ ...form, updated_at: new Date().toISOString() }).eq('id', editing.id)
        if (error) throw error
        toast.success('Contact updated')
      } else {
        const { error } = await supabase.from('outreach_contacts').insert({ ...form, user_id: user.id })
        if (error) throw error
        toast.success('Contact added')
      }
      closeModal(); load()
    } catch (err) { toast.error(err.message) } finally { setSaving(false) }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this contact?')) return
    const { error } = await supabase.from('outreach_contacts').delete().eq('id', id)
    if (error) toast.error(error.message)
    else { toast.success('Contact deleted'); load() }
  }

  async function handleBulkImport() {
    const lines = bulkText.trim().split('\n').filter(Boolean)
    if (!lines.length) return toast.error('No data found')
    const rows = lines.map(line => {
      const [name, email, company, market] = line.split(',').map(s => s.trim())
      return { name: name || '', email: email || '', company: company || '', market: market || 'US', user_id: user.id, status: 'queued', sequence_step: 0 }
    }).filter(r => r.name && r.email)
    if (!rows.length) return toast.error('No valid rows (need: Name, Email, Company, Market)')
    const { error } = await supabase.from('outreach_contacts').insert(rows)
    if (error) toast.error(error.message)
    else { toast.success(`Imported ${rows.length} contacts`); setBulkModal(false); setBulkText(''); load() }
  }

  const filtered = contacts.filter(c => {
    const q = search.toLowerCase()
    const match = !q || c.name?.toLowerCase().includes(q) || c.email?.toLowerCase().includes(q) || c.company?.toLowerCase().includes(q)
    return match && (!filterStatus || c.status === filterStatus) && (!filterMarket || c.market === filterMarket)
  })

  const stats = {
    total: contacts.length,
    sent: contacts.filter(c => ['sent', 'opened', 'replied', 'interested', 'converted'].includes(c.status)).length,
    replied: contacts.filter(c => ['replied', 'interested', 'converted'].includes(c.status)).length,
    converted: contacts.filter(c => c.status === 'converted').length,
  }
  const replyRate = stats.sent > 0 ? ((stats.replied / stats.sent) * 100).toFixed(1) : 0

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Cold Outreach</div>
          <div className="page-subtitle">{contacts.length} contacts tracked</div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-secondary" onClick={() => setBulkModal(true)}><Upload size={15} /> Bulk Import</button>
          <button className="btn btn-primary" onClick={openAdd}><Plus size={15} /> Add Contact</button>
        </div>
      </div>

      <div className="metrics-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 20 }}>
        {[
          { label: 'Total Leads', value: stats.total },
          { label: 'Emails Sent', value: stats.sent },
          { label: 'Replies', value: stats.replied },
          { label: 'Reply Rate', value: `${replyRate}%` },
        ].map(({ label, value }) => (
          <div key={label} className="metric-card">
            <div className="metric-label">{label}</div>
            <div className="metric-value">{value}</div>
          </div>
        ))}
      </div>

      <div className="filters-row">
        <div className="search-bar">
          <Search size={14} color="var(--text3)" />
          <input placeholder="Search contacts..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="form-control" style={{ width: 140 }} value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
          <option value="">All Statuses</option>
          {STATUSES.map(s => <option key={s}>{s}</option>)}
        </select>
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
                <div className="empty-state-title">No contacts found</div>
                <div className="empty-state-text">Add contacts or bulk import a CSV</div>
                <button className="btn btn-primary" onClick={openAdd}><Plus size={15} /> Add Contact</button>
              </div>
            ) : (
              <table>
                <thead><tr><th>Name</th><th>Email</th><th>Company</th><th>Market</th><th>Niche</th><th>Step</th><th>Status</th><th>Last Contact</th><th></th></tr></thead>
                <tbody>
                  {filtered.map(c => (
                    <tr key={c.id}>
                      <td className="font-medium">{c.name}</td>
                      <td style={{ color: 'var(--primary)' }}>{c.email}</td>
                      <td>{c.company || '—'}</td>
                      <td><span className="pill pill-blue">{c.market}</span></td>
                      <td className="text-muted">{c.niche || '—'}</td>
                      <td style={{ textAlign: 'center' }}>{c.sequence_step}</td>
                      <td><span className={`pill ${statusPillClass[c.status] || 'pill-gray'}`}>{c.status}</span></td>
                      <td className="text-muted text-sm">{c.last_contacted_at ? new Date(c.last_contacted_at).toLocaleDateString() : '—'}</td>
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
              <div className="modal-title">{editing ? 'Edit Contact' : 'Add Contact'}</div>
              <button className="btn btn-ghost btn-icon" onClick={closeModal}><X size={16} /></button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="form-row form-row-2">
                  <div className="form-group"><label className="form-label">Full Name *</label><input className="form-control" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Jane Smith" /></div>
                  <div className="form-group"><label className="form-label">Email *</label><input className="form-control" type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="jane@company.com" /></div>
                </div>
                <div className="form-row form-row-2">
                  <div className="form-group"><label className="form-label">Company</label><input className="form-control" value={form.company} onChange={e => setForm(f => ({ ...f, company: e.target.value }))} placeholder="Acme Apparel" /></div>
                  <div className="form-group"><label className="form-label">Website</label><input className="form-control" value={form.website} onChange={e => setForm(f => ({ ...f, website: e.target.value }))} placeholder="https://..." /></div>
                </div>
                <div className="form-row form-row-3">
                  <div className="form-group">
                    <label className="form-label">Market</label>
                    <select className="form-control" value={form.market} onChange={e => setForm(f => ({ ...f, market: e.target.value }))}>
                      {MARKETS.map(m => <option key={m}>{m}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Status</label>
                    <select className="form-control" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                      {STATUSES.map(s => <option key={s}>{s}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Sequence Step</label>
                    <input className="form-control" type="number" min="0" value={form.sequence_step} onChange={e => setForm(f => ({ ...f, sequence_step: parseInt(e.target.value) || 0 }))} />
                  </div>
                </div>
                <div className="form-row form-row-2">
                  <div className="form-group"><label className="form-label">Niche</label><input className="form-control" value={form.niche} onChange={e => setForm(f => ({ ...f, niche: e.target.value }))} placeholder="apparel, uniforms, merch..." /></div>
                  <div className="form-group"><label className="form-label">Last Contacted</label><input className="form-control" type="date" value={form.last_contacted_at?.slice(0, 10) || ''} onChange={e => setForm(f => ({ ...f, last_contacted_at: e.target.value }))} /></div>
                </div>
                <div className="form-group"><label className="form-label">Notes</label><textarea className="form-control" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Any notes..." /></div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? <span className="spinner" style={{ borderTopColor: 'white', width: 14, height: 14 }}></span> : editing ? 'Save Changes' : 'Add Contact'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {bulkModal && (
        <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && setBulkModal(false)}>
          <div className="modal">
            <div className="modal-header">
              <div className="modal-title">Bulk Import Contacts</div>
              <button className="btn btn-ghost btn-icon" onClick={() => setBulkModal(false)}><X size={16} /></button>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 12 }}>Paste CSV data — one contact per line:<br /><code style={{ background: 'var(--surface2)', padding: '2px 6px', borderRadius: 4, fontSize: 12 }}>Name, Email, Company, Market</code></p>
              <textarea className="form-control" rows={8} value={bulkText} onChange={e => setBulkText(e.target.value)} placeholder={"John Smith, john@acme.com, Acme Co, US\nJane Doe, jane@brand.co.uk, Brand Ltd, UK"} />
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setBulkModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleBulkImport}><Upload size={14} /> Import</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
