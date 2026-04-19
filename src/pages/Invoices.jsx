import { useEffect, useState, useRef } from 'react'
import { useAuth } from '../hooks/useAuth'
import { supabase } from '../lib/supabase'
import toast from 'react-hot-toast'
import { Plus, Search, Edit2, Trash2, X, Printer, Send } from 'lucide-react'

const STATUSES = ['draft', 'sent', 'paid', 'overdue', 'cancelled']
const CURRENCIES = ['USD', 'GBP', 'AUD']
const statusPillClass = { draft: 'pill-gray', sent: 'pill-blue', paid: 'pill-green', overdue: 'pill-red', cancelled: 'pill-gray' }

function genInvNum() { return 'INV-' + Date.now().toString().slice(-6) }

const emptyLine = { description: '', quantity: 1, rate: 0, amount: 0 }
const emptyForm = { client_id: '', order_id: '', invoice_number: genInvNum(), status: 'draft', currency: 'USD', tax_rate: 0, due_date: '', notes: '', line_items: [{ ...emptyLine }] }

export default function Invoices() {
  const { user } = useAuth()
  const [invoices, setInvoices] = useState([])
  const [clients, setClients] = useState([])
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [modal, setModal] = useState(false)
  const [previewModal, setPreviewModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [previewInv, setPreviewInv] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const printRef = useRef()

  useEffect(() => { if (user) { load(); loadClients(); loadOrders() } }, [user])

  async function load() {
    setLoading(true)
    const { data } = await supabase.from('invoices').select('*, clients(name, email, company)').eq('user_id', user.id).order('created_at', { ascending: false })
    setInvoices(data || [])
    setLoading(false)
  }
  async function loadClients() {
    const { data } = await supabase.from('clients').select('id, name, email, company').eq('user_id', user.id).order('name')
    setClients(data || [])
  }
  async function loadOrders() {
    const { data } = await supabase.from('orders').select('id, order_number, title, price').eq('user_id', user.id).order('created_at', { ascending: false })
    setOrders(data || [])
  }

  const openAdd = () => { setEditing(null); setForm({ ...emptyForm, invoice_number: genInvNum(), line_items: [{ ...emptyLine }] }); setModal(true) }
  const openEdit = (inv) => {
    setEditing(inv)
    setForm({ ...inv, due_date: inv.due_date ? inv.due_date.slice(0, 10) : '', line_items: inv.line_items || [{ ...emptyLine }] })
    setModal(true)
  }
  const openPreview = (inv) => { setPreviewInv(inv); setPreviewModal(true) }
  const closeModal = () => { setModal(false); setEditing(null) }

  const calcLine = (lines) => lines.map(l => ({ ...l, amount: parseFloat(l.quantity || 0) * parseFloat(l.rate || 0) }))
  const subtotal = (lines) => calcLine(lines).reduce((s, l) => s + l.amount, 0)
  const total = (lines, taxRate) => { const sub = subtotal(lines); return sub + (sub * (parseFloat(taxRate) || 0) / 100) }

  function updateLine(i, field, value) {
    const lines = [...form.line_items]
    lines[i] = { ...lines[i], [field]: value }
    setForm(f => ({ ...f, line_items: calcLine(lines) }))
  }
  function addLine() { setForm(f => ({ ...f, line_items: [...f.line_items, { ...emptyLine }] })) }
  function removeLine(i) { setForm(f => ({ ...f, line_items: f.line_items.filter((_, idx) => idx !== i) })) }

  async function handleSave(e) {
    e.preventDefault()
    if (!form.invoice_number.trim()) return toast.error('Invoice number required')
    setSaving(true)
    try {
      const lines = calcLine(form.line_items)
      const sub = subtotal(lines)
      const taxAmt = sub * (parseFloat(form.tax_rate) || 0) / 100
      const tot = sub + taxAmt
      const payload = { ...form, user_id: user.id, subtotal: sub, tax_amount: taxAmt, total: tot, line_items: lines, due_date: form.due_date || null, client_id: form.client_id || null, order_id: form.order_id || null }
      if (editing) {
        const { error } = await supabase.from('invoices').update({ ...payload, updated_at: new Date().toISOString() }).eq('id', editing.id)
        if (error) throw error
        toast.success('Invoice updated')
      } else {
        const { error } = await supabase.from('invoices').insert(payload)
        if (error) throw error
        toast.success('Invoice created')
      }
      closeModal(); load()
    } catch (err) { toast.error(err.message) } finally { setSaving(false) }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this invoice?')) return
    const { error } = await supabase.from('invoices').delete().eq('id', id)
    if (error) toast.error(error.message)
    else { toast.success('Invoice deleted'); load() }
  }

  async function markPaid(inv) {
    await supabase.from('invoices').update({ status: 'paid', paid_at: new Date().toISOString() }).eq('id', inv.id)
    toast.success('Marked as paid')
    load()
  }

  function handlePrint() {
    const content = printRef.current?.innerHTML
    if (!content) return
    const w = window.open('', '_blank')
    w.document.write(`<html><head><title>Invoice ${previewInv?.invoice_number}</title><style>
      * { box-sizing: border-box; margin: 0; padding: 0; } body { font-family: Arial, sans-serif; font-size: 13px; color: #222; padding: 40px; }
      h1 { font-size: 28px; color: #1D9E75; } h2 { font-size: 16px; margin-bottom: 4px; }
      table { width: 100%; border-collapse: collapse; margin: 20px 0; }
      th { background: #f5f5f5; padding: 10px; text-align: left; font-size: 11px; text-transform: uppercase; border-bottom: 2px solid #ddd; }
      td { padding: 10px; border-bottom: 1px solid #eee; }
      .total-row td { font-weight: bold; font-size: 15px; border-top: 2px solid #1D9E75; }
      .meta { display: flex; justify-content: space-between; margin: 24px 0; }
      .label { font-size: 11px; color: #888; margin-bottom: 2px; }
      .pill { display: inline-block; padding: 3px 10px; border-radius: 20px; font-size: 11px; background: #E1F5EE; color: #0F6E56; }
    </style></head><body>${content}</body></html>`)
    w.document.close()
    w.focus()
    setTimeout(() => { w.print(); w.close() }, 300)
  }

  const filtered = invoices.filter(inv => {
    const q = search.toLowerCase()
    const match = !q || inv.invoice_number?.toLowerCase().includes(q) || inv.clients?.name?.toLowerCase().includes(q)
    return match && (!filterStatus || inv.status === filterStatus)
  })

  const totalRevenue = invoices.filter(i => i.status === 'paid').reduce((s, i) => s + (i.total || 0), 0)
  const outstanding = invoices.filter(i => ['sent', 'overdue'].includes(i.status)).reduce((s, i) => s + (i.total || 0), 0)

  const clientById = (id) => clients.find(c => c.id === id)

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Invoices</div>
          <div className="page-subtitle">{invoices.length} total invoices</div>
        </div>
        <button className="btn btn-primary" onClick={openAdd}><Plus size={15} /> New Invoice</button>
      </div>

      <div className="metrics-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 20 }}>
        {[
          { label: 'Total Invoices', value: invoices.length },
          { label: 'Revenue Collected', value: `$${totalRevenue.toFixed(2)}` },
          { label: 'Outstanding', value: `$${outstanding.toFixed(2)}` },
          { label: 'Unpaid Count', value: invoices.filter(i => ['sent', 'overdue'].includes(i.status)).length },
        ].map(({ label, value }) => (
          <div key={label} className="metric-card"><div className="metric-label">{label}</div><div className="metric-value">{value}</div></div>
        ))}
      </div>

      <div className="filters-row">
        <div className="search-bar">
          <Search size={14} color="var(--text3)" />
          <input placeholder="Search invoices..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="form-control" style={{ width: 140 }} value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
          <option value="">All Statuses</option>
          {STATUSES.map(s => <option key={s}>{s}</option>)}
        </select>
      </div>

      <div className="card">
        <div className="table-wrap">
          {loading ? <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" style={{ margin: 'auto' }}></div></div>
            : filtered.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-title">No invoices yet</div>
                <div className="empty-state-text">Create your first invoice</div>
                <button className="btn btn-primary" onClick={openAdd}><Plus size={15} /> New Invoice</button>
              </div>
            ) : (
              <table>
                <thead><tr><th>Invoice #</th><th>Client</th><th>Subtotal</th><th>Tax</th><th>Total</th><th>Currency</th><th>Status</th><th>Due Date</th><th></th></tr></thead>
                <tbody>
                  {filtered.map(inv => (
                    <tr key={inv.id}>
                      <td className="font-medium">{inv.invoice_number}</td>
                      <td>{inv.clients?.name || '—'}</td>
                      <td>${(inv.subtotal || 0).toFixed(2)}</td>
                      <td>${(inv.tax_amount || 0).toFixed(2)}</td>
                      <td className="font-medium">${(inv.total || 0).toFixed(2)}</td>
                      <td><span className="pill pill-gray">{inv.currency}</span></td>
                      <td><span className={`pill ${statusPillClass[inv.status] || 'pill-gray'}`}>{inv.status}</span></td>
                      <td className="text-muted text-sm">{inv.due_date ? new Date(inv.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button className="btn btn-ghost btn-icon btn-sm" title="Preview & Print" onClick={() => openPreview(inv)}><Printer size={13} /></button>
                          {inv.status !== 'paid' && <button className="btn btn-ghost btn-icon btn-sm" title="Mark Paid" onClick={() => markPaid(inv)} style={{ color: 'var(--primary)' }}><Send size={13} /></button>}
                          <button className="btn btn-ghost btn-icon btn-sm" onClick={() => openEdit(inv)}><Edit2 size={13} /></button>
                          <button className="btn btn-ghost btn-icon btn-sm" onClick={() => handleDelete(inv.id)} style={{ color: 'var(--danger)' }}><Trash2 size={13} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
        </div>
      </div>

      {/* Create/Edit Modal */}
      {modal && (
        <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && closeModal()}>
          <div className="modal modal-lg">
            <div className="modal-header">
              <div className="modal-title">{editing ? 'Edit Invoice' : 'New Invoice'}</div>
              <button className="btn btn-ghost btn-icon" onClick={closeModal}><X size={16} /></button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="form-row form-row-2">
                  <div className="form-group"><label className="form-label">Invoice Number</label><input className="form-control" value={form.invoice_number} onChange={e => setForm(f => ({ ...f, invoice_number: e.target.value }))} /></div>
                  <div className="form-group">
                    <label className="form-label">Client</label>
                    <select className="form-control" value={form.client_id} onChange={e => setForm(f => ({ ...f, client_id: e.target.value }))}>
                      <option value="">Select client</option>
                      {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                </div>
                <div className="form-row form-row-3">
                  <div className="form-group">
                    <label className="form-label">Status</label>
                    <select className="form-control" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                      {STATUSES.map(s => <option key={s}>{s}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Currency</label>
                    <select className="form-control" value={form.currency} onChange={e => setForm(f => ({ ...f, currency: e.target.value }))}>
                      {CURRENCIES.map(c => <option key={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="form-group"><label className="form-label">Due Date</label><input className="form-control" type="date" value={form.due_date} onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} /></div>
                </div>

                {/* Line Items */}
                <div style={{ marginBottom: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <label className="form-label" style={{ margin: 0 }}>Line Items</label>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={addLine}><Plus size={12} /> Add Line</button>
                  </div>
                  <div style={{ border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead><tr style={{ background: 'var(--surface2)' }}>
                        <th style={{ padding: '8px 12px', fontSize: 11, fontWeight: 600, color: 'var(--text3)', textAlign: 'left', width: '45%' }}>Description</th>
                        <th style={{ padding: '8px 12px', fontSize: 11, fontWeight: 600, color: 'var(--text3)', textAlign: 'right', width: '15%' }}>Qty</th>
                        <th style={{ padding: '8px 12px', fontSize: 11, fontWeight: 600, color: 'var(--text3)', textAlign: 'right', width: '20%' }}>Rate</th>
                        <th style={{ padding: '8px 12px', fontSize: 11, fontWeight: 600, color: 'var(--text3)', textAlign: 'right', width: '15%' }}>Amount</th>
                        <th style={{ width: '5%' }}></th>
                      </tr></thead>
                      <tbody>
                        {form.line_items.map((line, i) => (
                          <tr key={i} style={{ borderTop: '1px solid var(--border)' }}>
                            <td style={{ padding: '6px 8px' }}><input className="form-control" style={{ border: 'none', background: 'transparent', padding: '4px 6px' }} value={line.description} onChange={e => updateLine(i, 'description', e.target.value)} placeholder="Service description" /></td>
                            <td style={{ padding: '6px 8px' }}><input className="form-control" style={{ border: 'none', background: 'transparent', padding: '4px 6px', textAlign: 'right' }} type="number" min="1" value={line.quantity} onChange={e => updateLine(i, 'quantity', e.target.value)} /></td>
                            <td style={{ padding: '6px 8px' }}><input className="form-control" style={{ border: 'none', background: 'transparent', padding: '4px 6px', textAlign: 'right' }} type="number" min="0" step="0.01" value={line.rate} onChange={e => updateLine(i, 'rate', e.target.value)} /></td>
                            <td style={{ padding: '6px 12px', textAlign: 'right', fontWeight: 500, fontSize: 13 }}>${(parseFloat(line.quantity || 0) * parseFloat(line.rate || 0)).toFixed(2)}</td>
                            <td style={{ padding: '6px 8px', textAlign: 'center' }}>{form.line_items.length > 1 && <button type="button" onClick={() => removeLine(i)} style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', fontSize: 16, lineHeight: 1 }}>×</button>}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div style={{ padding: '10px 12px', background: 'var(--surface2)', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: 24 }}>
                      <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
                        <span style={{ fontSize: 12, color: 'var(--text3)' }}>Subtotal: <strong>${subtotal(calcLine(form.line_items)).toFixed(2)}</strong></span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: 12, color: 'var(--text3)' }}>Tax %</span>
                          <input type="number" min="0" max="100" step="0.1" value={form.tax_rate} onChange={e => setForm(f => ({ ...f, tax_rate: e.target.value }))} style={{ width: 60, padding: '4px 6px', border: '1px solid var(--border)', borderRadius: 6, fontSize: 12 }} />
                        </div>
                        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>Total: ${total(calcLine(form.line_items), form.tax_rate).toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="form-group"><label className="form-label">Notes</label><textarea className="form-control" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Payment terms, bank details, thank you note..." /></div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? <span className="spinner" style={{ borderTopColor: 'white', width: 14, height: 14 }}></span> : editing ? 'Save Changes' : 'Create Invoice'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Print Preview Modal */}
      {previewModal && previewInv && (
        <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && setPreviewModal(false)}>
          <div className="modal modal-lg">
            <div className="modal-header">
              <div className="modal-title">Invoice Preview — {previewInv.invoice_number}</div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-primary btn-sm" onClick={handlePrint}><Printer size={13} /> Print / Save PDF</button>
                <button className="btn btn-ghost btn-icon" onClick={() => setPreviewModal(false)}><X size={16} /></button>
              </div>
            </div>
            <div className="modal-body" style={{ background: '#f8f8f8' }}>
              <div ref={printRef} style={{ background: 'white', padding: 40, borderRadius: 8 }}>
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 40 }}>
                  <div>
                    <div style={{ fontSize: 28, fontWeight: 700, color: '#1D9E75' }}>Thread House Design</div>
                    <div style={{ fontSize: 13, color: '#666', marginTop: 4 }}>info@threadhousedesign.com</div>
                    <div style={{ fontSize: 13, color: '#666' }}>threadhousedesign.com</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 22, fontWeight: 700, color: '#222' }}>INVOICE</div>
                    <div style={{ fontSize: 14, color: '#666', marginTop: 4 }}>{previewInv.invoice_number}</div>
                    <div style={{ display: 'inline-block', marginTop: 8, padding: '3px 12px', borderRadius: 20, fontSize: 11, fontWeight: 600, background: previewInv.status === 'paid' ? '#E1F5EE' : '#fff9db', color: previewInv.status === 'paid' ? '#0F6E56' : '#7c5e00' }}>{previewInv.status.toUpperCase()}</div>
                  </div>
                </div>

                {/* Bill To + Meta */}
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 32 }}>
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 600, color: '#999', textTransform: 'uppercase', marginBottom: 6 }}>Bill To</div>
                    <div style={{ fontSize: 15, fontWeight: 600 }}>{previewInv.clients?.name || 'Client Name'}</div>
                    {previewInv.clients?.company && <div style={{ fontSize: 13, color: '#555' }}>{previewInv.clients.company}</div>}
                    {previewInv.clients?.email && <div style={{ fontSize: 13, color: '#1D9E75' }}>{previewInv.clients.email}</div>}
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ marginBottom: 6 }}><span style={{ fontSize: 11, color: '#999', textTransform: 'uppercase' }}>Issue Date</span><div style={{ fontSize: 13, fontWeight: 500 }}>{new Date(previewInv.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</div></div>
                    {previewInv.due_date && <div><span style={{ fontSize: 11, color: '#999', textTransform: 'uppercase' }}>Due Date</span><div style={{ fontSize: 13, fontWeight: 500 }}>{new Date(previewInv.due_date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</div></div>}
                  </div>
                </div>

                {/* Line Items */}
                <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 24 }}>
                  <thead>
                    <tr style={{ background: '#f5f5f5' }}>
                      <th style={{ padding: '10px 12px', textAlign: 'left', fontSize: 11, fontWeight: 600, color: '#888', textTransform: 'uppercase', borderBottom: '2px solid #ddd' }}>Description</th>
                      <th style={{ padding: '10px 12px', textAlign: 'right', fontSize: 11, fontWeight: 600, color: '#888', textTransform: 'uppercase', borderBottom: '2px solid #ddd' }}>Qty</th>
                      <th style={{ padding: '10px 12px', textAlign: 'right', fontSize: 11, fontWeight: 600, color: '#888', textTransform: 'uppercase', borderBottom: '2px solid #ddd' }}>Rate</th>
                      <th style={{ padding: '10px 12px', textAlign: 'right', fontSize: 11, fontWeight: 600, color: '#888', textTransform: 'uppercase', borderBottom: '2px solid #ddd' }}>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(previewInv.line_items || []).map((line, i) => (
                      <tr key={i} style={{ borderBottom: '1px solid #eee' }}>
                        <td style={{ padding: '12px', fontSize: 13 }}>{line.description || '—'}</td>
                        <td style={{ padding: '12px', textAlign: 'right', fontSize: 13 }}>{line.quantity}</td>
                        <td style={{ padding: '12px', textAlign: 'right', fontSize: 13 }}>{previewInv.currency} {parseFloat(line.rate || 0).toFixed(2)}</td>
                        <td style={{ padding: '12px', textAlign: 'right', fontSize: 13, fontWeight: 500 }}>{previewInv.currency} {(line.amount || 0).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Totals */}
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <div style={{ width: 240 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', fontSize: 13, color: '#555' }}>
                      <span>Subtotal</span><span>{previewInv.currency} {(previewInv.subtotal || 0).toFixed(2)}</span>
                    </div>
                    {previewInv.tax_rate > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', fontSize: 13, color: '#555' }}>
                        <span>Tax ({previewInv.tax_rate}%)</span><span>{previewInv.currency} {(previewInv.tax_amount || 0).toFixed(2)}</span>
                      </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', fontSize: 16, fontWeight: 700, color: '#222', borderTop: '2px solid #1D9E75', marginTop: 4 }}>
                      <span>Total</span><span style={{ color: '#1D9E75' }}>{previewInv.currency} {(previewInv.total || 0).toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                {previewInv.notes && (
                  <div style={{ marginTop: 32, padding: 16, background: '#f9f9f9', borderRadius: 8 }}>
                    <div style={{ fontSize: 11, fontWeight: 600, color: '#999', textTransform: 'uppercase', marginBottom: 6 }}>Notes</div>
                    <div style={{ fontSize: 13, color: '#555', lineHeight: 1.6 }}>{previewInv.notes}</div>
                  </div>
                )}

                <div style={{ marginTop: 40, paddingTop: 20, borderTop: '1px solid #eee', textAlign: 'center', fontSize: 12, color: '#999' }}>
                  Thank you for your business — Thread House Design
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
