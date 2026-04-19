import { useEffect, useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { supabase } from '../lib/supabase'
import toast from 'react-hot-toast'
import { Plus, Search, Edit2, Trash2, X, CheckSquare, Square } from 'lucide-react'

const PRIORITIES = ['low', 'normal', 'high', 'urgent']
const STATUSES = ['todo', 'in_progress', 'done']
const priorityColors = { low: 'var(--text3)', normal: 'var(--primary)', high: 'var(--warning)', urgent: 'var(--danger)' }

const emptyForm = { title: '', description: '', status: 'todo', priority: 'normal', due_date: '', client_id: '', order_id: '' }

export default function Tasks() {
  const { user } = useAuth()
  const [tasks, setTasks] = useState([])
  const [clients, setClients] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState('todo')
  const [filterPriority, setFilterPriority] = useState('')
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  useEffect(() => { if (user) { load(); loadClients() } }, [user])

  async function load() {
    setLoading(true)
    const { data } = await supabase.from('tasks').select('*, clients(name)').eq('user_id', user.id).order('due_date', { ascending: true, nullsFirst: false })
    setTasks(data || [])
    setLoading(false)
  }

  async function loadClients() {
    const { data } = await supabase.from('clients').select('id, name').eq('user_id', user.id).order('name')
    setClients(data || [])
  }

  const openAdd = () => { setEditing(null); setForm(emptyForm); setModal(true) }
  const openEdit = (t) => { setEditing(t); setForm({ ...t, due_date: t.due_date ? t.due_date.slice(0, 16) : '' }); setModal(true) }
  const closeModal = () => { setModal(false); setEditing(null) }

  async function handleSave(e) {
    e.preventDefault()
    if (!form.title.trim()) return toast.error('Title required')
    setSaving(true)
    try {
      const payload = { ...form, user_id: user.id, due_date: form.due_date || null, client_id: form.client_id || null }
      if (editing) {
        const { error } = await supabase.from('tasks').update({ ...payload, updated_at: new Date().toISOString() }).eq('id', editing.id)
        if (error) throw error
        toast.success('Task updated')
      } else {
        const { error } = await supabase.from('tasks').insert(payload)
        if (error) throw error
        toast.success('Task added')
      }
      closeModal(); load()
    } catch (err) { toast.error(err.message) } finally { setSaving(false) }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this task?')) return
    const { error } = await supabase.from('tasks').delete().eq('id', id)
    if (error) toast.error(error.message)
    else { toast.success('Task deleted'); load() }
  }

  async function toggleDone(task) {
    const newStatus = task.status === 'done' ? 'todo' : 'done'
    await supabase.from('tasks').update({ status: newStatus, completed_at: newStatus === 'done' ? new Date().toISOString() : null }).eq('id', task.id)
    load()
  }

  const filtered = tasks.filter(t => {
    const q = search.toLowerCase()
    const match = !q || t.title?.toLowerCase().includes(q) || t.clients?.name?.toLowerCase().includes(q)
    return match && (!filterStatus || t.status === filterStatus) && (!filterPriority || t.priority === filterPriority)
  })

  const isOverdue = (t) => t.due_date && new Date(t.due_date) < new Date() && t.status !== 'done'
  const formatDue = (d) => {
    if (!d) return '—'
    const date = new Date(d)
    const today = new Date(); today.setHours(0,0,0,0)
    const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1)
    if (date < today) return 'Overdue'
    if (date >= today && date < tomorrow) return 'Today'
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }

  const counts = { todo: tasks.filter(t => t.status === 'todo').length, in_progress: tasks.filter(t => t.status === 'in_progress').length, done: tasks.filter(t => t.status === 'done').length }

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Tasks</div>
          <div className="page-subtitle">{counts.todo} open · {counts.in_progress} in progress · {counts.done} done</div>
        </div>
        <button className="btn btn-primary" onClick={openAdd}><Plus size={15} /> Add Task</button>
      </div>

      <div className="filters-row">
        <div className="search-bar">
          <Search size={14} color="var(--text3)" />
          <input placeholder="Search tasks..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <div style={{ display: 'flex', background: 'var(--surface2)', borderRadius: 8, padding: 2 }}>
          {[['', 'All'], ['todo', 'To Do'], ['in_progress', 'In Progress'], ['done', 'Done']].map(([val, label]) => (
            <button key={val} className={`btn btn-sm ${filterStatus === val ? 'btn-secondary' : 'btn-ghost'}`} onClick={() => setFilterStatus(val)}>{label}</button>
          ))}
        </div>
        <select className="form-control" style={{ width: 130 }} value={filterPriority} onChange={e => setFilterPriority(e.target.value)}>
          <option value="">All Priorities</option>
          {PRIORITIES.map(p => <option key={p} style={{ textTransform: 'capitalize' }}>{p}</option>)}
        </select>
      </div>

      <div className="card">
        {loading ? <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" style={{ margin: 'auto' }}></div></div>
          : filtered.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-title">No tasks found</div>
              <div className="empty-state-text">{filterStatus === 'done' ? 'No completed tasks yet' : 'Add your first task'}</div>
              {filterStatus !== 'done' && <button className="btn btn-primary" onClick={openAdd}><Plus size={15} /> Add Task</button>}
            </div>
          ) : (
            <div>
              {filtered.map(t => (
                <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 20px', borderBottom: '1px solid var(--border)', opacity: t.status === 'done' ? 0.6 : 1 }}>
                  <button className="btn btn-ghost btn-icon" onClick={() => toggleDone(t)} style={{ flexShrink: 0, color: t.status === 'done' ? 'var(--primary)' : 'var(--text3)' }}>
                    {t.status === 'done' ? <CheckSquare size={18} /> : <Square size={18} />}
                  </button>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text)', textDecoration: t.status === 'done' ? 'line-through' : 'none' }}>{t.title}</div>
                    {t.description && <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 2 }}>{t.description}</div>}
                    {t.clients?.name && <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>Client: {t.clients.name}</div>}
                  </div>
                  <div style={{ display: 'flex', align: 'center', gap: 10, flexShrink: 0 }}>
                    <span style={{ fontSize: 11, fontWeight: 600, color: priorityColors[t.priority], textTransform: 'capitalize' }}>{t.priority}</span>
                    <span style={{ fontSize: 12, color: isOverdue(t) ? 'var(--danger)' : 'var(--text3)', fontWeight: isOverdue(t) ? 600 : 400, minWidth: 60, textAlign: 'right' }}>{formatDue(t.due_date)}</span>
                    <button className="btn btn-ghost btn-icon btn-sm" onClick={() => openEdit(t)}><Edit2 size={13} /></button>
                    <button className="btn btn-ghost btn-icon btn-sm" onClick={() => handleDelete(t.id)} style={{ color: 'var(--danger)' }}><Trash2 size={13} /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
      </div>

      {modal && (
        <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && closeModal()}>
          <div className="modal">
            <div className="modal-header">
              <div className="modal-title">{editing ? 'Edit Task' : 'Add Task'}</div>
              <button className="btn btn-ghost btn-icon" onClick={closeModal}><X size={16} /></button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="form-group"><label className="form-label">Task Title *</label><input className="form-control" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="e.g. Send revised DST file to client" autoFocus /></div>
                <div className="form-group"><label className="form-label">Description</label><textarea className="form-control" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="More details..." /></div>
                <div className="form-row form-row-2">
                  <div className="form-group">
                    <label className="form-label">Priority</label>
                    <select className="form-control" value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value }))}>
                      {PRIORITIES.map(p => <option key={p} style={{ textTransform: 'capitalize' }}>{p}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Status</label>
                    <select className="form-control" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                      {STATUSES.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                    </select>
                  </div>
                </div>
                <div className="form-row form-row-2">
                  <div className="form-group"><label className="form-label">Due Date</label><input className="form-control" type="datetime-local" value={form.due_date} onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} /></div>
                  <div className="form-group">
                    <label className="form-label">Related Client</label>
                    <select className="form-control" value={form.client_id} onChange={e => setForm(f => ({ ...f, client_id: e.target.value }))}>
                      <option value="">No client</option>
                      {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? <span className="spinner" style={{ borderTopColor: 'white', width: 14, height: 14 }}></span> : editing ? 'Save Changes' : 'Add Task'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
