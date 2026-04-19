import { useEffect, useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { supabase } from '../lib/supabase'
import toast from 'react-hot-toast'
import { Plus, Search, Edit2, Trash2, X } from 'lucide-react'

const SERVICES = ['digitizing', 'vector_art', 'patches']
const STATUSES = ['pending', 'in_progress', 'in_review', 'delivered', 'revision', 'cancelled']
const PRIORITIES = ['low', 'normal', 'high', 'urgent']

const statusPillClass = { pending: 'pill-gray', in_progress: 'pill-yellow', in_review: 'pill-blue', delivered: 'pill-green', revision: 'pill-purple', cancelled: 'pill-red' }

function genOrderNum() { return 'THD-' + Date.now().toString().slice(-6) }

const emptyForm = { client_id: '', order_number: genOrderNum(), service_type: 'digitizing', title: '', description: '', status: 'pending', priority: 'normal', price: '', paid: false, due_date: '', notes: '' }

export default function Orders() {
  const { user } = useAuth()
  const [orders, setOrders] = useState([])
  const [clients, setClients] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterService, setFilterService] = useState('')
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  useEffect(() => { if (user) { load(); loadClients() } }, [user])

  async function load() {
    setLoading(true)
    const { data } = await supabase.from('orders').select('*, clients(name)').eq('user_id', user.id).order('created_at', { ascending: false })
    setOrders(data || [])
    setLoading(false)
  }

  async function loadClients() {
    const { data } = await supabase.from('clients').select('id, name').eq('user_id', user.id).order('name')
    setClients(data || [])
  }

  const openAdd = () => { setEditing(null); setForm({ ...emptyForm, order_number: genOrderNum() }); setModal(true) }
  const openEdit = (o) => { setEditing(o); setForm({ ...o, due_date: o.due_date ? o.due_date.slice(0, 16) : '' }); setModal(true) }
  const closeModal = () => { setModal(false); setEditing(null) }

  async function handleSave(e) {
    e.preventDefault()
    if (!form.title.trim()) return toast.error('Title is required')
    setSaving(true)
    try {
      const payload = { ...form, user_id: user.id, price: parseFloat(form.price) || 0, due_date: form.due_date || null }
      if (editing) {
        const { error } = await supabase.from('orders').update({ ...payload, updated_at: new Date().toISOString() }).eq('id', editing.id)
        if (error) throw error
        toast.success('Order updated')
      } else {
        const { error } = await supabase.from('orders').insert(payload)
        if (error) throw error
        toast.success('Order created')
      }
      closeModal(); load()
    } catch (err) { toast.error(err.message) } finally { setSaving(false) }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this order?')) return
    const { error } = await supabase.from('orders').delete().eq('id', id)
    if (error) toast.error(error.message)
    else { toast.success('Order deleted'); load() }
  }

  async function togglePaid(o) {
    await supabase.from('orders').update({ paid: !o.paid }).eq('id', o.id)
    load()
  }

  const filtered = orders.filter(o => {
    const q = search.toLowerCase()
    const match = !q || o.title?.toLowerCase().includes(q) || o.clients?.name?.toLowerCase().includes(q) || o.order_number?.toLowerCase().includes(q)
    return match && (!filterStatus || o.status === filterStatus) && (!filterService || o.service_type === filterService)
  })

  const isOverdue = (o) => o.due_date && new Date(o.due_date) < new Date() && o.status !== 'delivered'

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Orders</div>
          <div className="page-subtitle">{orders.length} total orders</div>
        </div>
        <button className="btn btn-primary" onClick={openAdd}><Plus size={15} /> New Order</button>
      </div>

      <div className="filters-row">
        <div className="search-bar">
          <Search size={14} color="var(--text3)" />
          <input placeholder="Search orders..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="form-control" style={{ width: 140 }} value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
          <option value="">All Statuses</option>
          {STATUSES.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
        </select>
        <select className="form-control" style={{ width: 140 }} value={filterService} onChange={e => setFilterService(e.target.value)}>
          <option value="">All Services</option>
          {SERVICES.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
        </select>
      </div>

      <div className="card">
        <div className="table-wrap">
          {loading ? <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" style={{ margin: 'auto' }}></div></div>
            : filtered.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-title">No orders found</div>
                <div className="empty-state-text">{search ? 'Try a different search' : 'Create your first order'}</div>
                {!search && <button className="btn btn-primary" onClick={openAdd}><Plus size={15} /> New Order</button>}
              </div>
            ) : (
              <table>
                <thead><tr><th>#</th><th>Client</th><th>Title</th><th>Service</th><th>Price</th><th>Paid</th><th>Priority</th><th>Status</th><th>Due</th><th></th></tr></thead>
                <tbody>
                  {filtered.map(o => (
                    <tr key={o.id}>
                      <td className="text-muted text-sm">{o.order_number}</td>
                      <td className="font-medium">{o.clients?.name || '—'}</td>
                      <td>{o.title}</td>
                      <td><span className="pill pill-gray">{o.service_type?.replace('_', ' ')}</span></td>
                      <td className="font-medium">${o.price}</td>
                      <td>
                        <button onClick={() => togglePaid(o)} className={`pill ${o.paid ? 'pill-green' : 'pill-gray'}`} style={{ border: 'none', cursor: 'pointer' }}>
                          {o.paid ? 'Paid' : 'Unpaid'}
                        </button>
                      </td>
                      <td><span className={`pill ${o.priority === 'urgent' ? 'pill-red' : o.priority === 'high' ? 'pill-yellow' : 'pill-gray'}`}>{o.priority}</span></td>
                      <td><span className={`pill ${statusPillClass[o.status] || 'pill-gray'}`}>{o.status?.replace('_', ' ')}</span></td>
                      <td style={{ color: isOverdue(o) ? 'var(--danger)' : 'var(--text3)', fontSize: 12, fontWeight: isOverdue(o) ? 600 : 400 }}>
                        {o.due_date ? new Date(o.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—'}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button className="btn btn-ghost btn-icon btn-sm" onClick={() => openEdit(o)}><Edit2 size={13} /></button>
                          <button className="btn btn-ghost btn-icon btn-sm" onClick={() => handleDelete(o.id)} style={{ color: 'var(--danger)' }}><Trash2 size={13} /></button>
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
          <div className="modal modal-lg">
            <div className="modal-header">
              <div className="modal-title">{editing ? 'Edit Order' : 'New Order'}</div>
              <button className="btn btn-ghost btn-icon" onClick={closeModal}><X size={16} /></button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="form-row form-row-2">
                  <div className="form-group">
                    <label className="form-label">Order Number</label>
                    <input className="form-control" value={form.order_number} onChange={e => setForm(f => ({ ...f, order_number: e.target.value }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Client</label>
                    <select className="form-control" value={form.client_id} onChange={e => setForm(f => ({ ...f, client_id: e.target.value }))}>
                      <option value="">No client</option>
                      {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Title *</label>
                  <input className="form-control" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="e.g. Left Chest Logo Digitizing" />
                </div>
                <div className="form-row form-row-3">
                  <div className="form-group">
                    <label className="form-label">Service Type</label>
                    <select className="form-control" value={form.service_type} onChange={e => setForm(f => ({ ...f, service_type: e.target.value }))}>
                      {SERVICES.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Status</label>
                    <select className="form-control" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                      {STATUSES.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Priority</label>
                    <select className="form-control" value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value }))}>
                      {PRIORITIES.map(p => <option key={p}>{p}</option>)}
                    </select>
                  </div>
                </div>
                <div className="form-row form-row-3">
                  <div className="form-group">
                    <label className="form-label">Price ($)</label>
                    <input className="form-control" type="number" step="0.01" min="0" value={form.price} onChange={e => setForm(f => ({ ...f, price: e.target.value }))} placeholder="25.00" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Due Date</label>
                    <input className="form-control" type="datetime-local" value={form.due_date} onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} />
                  </div>
                  <div className="form-group" style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: 2 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13, color: 'var(--text2)' }}>
                      <input type="checkbox" checked={form.paid} onChange={e => setForm(f => ({ ...f, paid: e.target.checked }))} style={{ width: 16, height: 16 }} />
                      Mark as Paid
                    </label>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Description / Notes</label>
                  <textarea className="form-control" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Design details, stitch count, colors, special requirements..." />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? <span className="spinner" style={{ borderTopColor: 'white', width: 14, height: 14 }}></span> : editing ? 'Save Changes' : 'Create Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
