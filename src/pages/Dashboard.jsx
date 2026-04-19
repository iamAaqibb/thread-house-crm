import { useEffect, useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { supabase } from '../lib/supabase'
import { useNavigate } from 'react-router-dom'
import { Users, ShoppingBag, Mail, TrendingUp, CheckSquare, FileText, Clock, AlertCircle } from 'lucide-react'

export default function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [stats, setStats] = useState({ clients: 0, orders: 0, outreach: 0, deals: 0, tasks: 0, revenue: 0, pending_orders: 0, overdue_tasks: 0 })
  const [recentOrders, setRecentOrders] = useState([])
  const [recentTasks, setRecentTasks] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (user) loadDashboard()
  }, [user])

  async function loadDashboard() {
    setLoading(true)
    const uid = user.id
    const [
      { count: clients },
      { count: orders },
      { count: outreach },
      { count: deals },
      { count: tasks },
      { data: revenueData },
      { count: pending_orders },
      { count: overdue_tasks },
      { data: ordersData },
      { data: tasksData }
    ] = await Promise.all([
      supabase.from('clients').select('*', { count: 'exact', head: true }).eq('user_id', uid),
      supabase.from('orders').select('*', { count: 'exact', head: true }).eq('user_id', uid),
      supabase.from('outreach_contacts').select('*', { count: 'exact', head: true }).eq('user_id', uid),
      supabase.from('deals').select('*', { count: 'exact', head: true }).eq('user_id', uid),
      supabase.from('tasks').select('*', { count: 'exact', head: true }).eq('user_id', uid).eq('status', 'todo'),
      supabase.from('orders').select('price').eq('user_id', uid).eq('paid', true),
      supabase.from('orders').select('*', { count: 'exact', head: true }).eq('user_id', uid).in('status', ['pending', 'in_progress']),
      supabase.from('tasks').select('*', { count: 'exact', head: true }).eq('user_id', uid).eq('status', 'todo').lt('due_date', new Date().toISOString()),
      supabase.from('orders').select('*, clients(name)').eq('user_id', uid).order('created_at', { ascending: false }).limit(5),
      supabase.from('tasks').select('*').eq('user_id', uid).eq('status', 'todo').order('due_date', { ascending: true }).limit(5),
    ])
    const revenue = revenueData?.reduce((sum, o) => sum + (o.price || 0), 0) || 0
    setStats({ clients: clients || 0, orders: orders || 0, outreach: outreach || 0, deals: deals || 0, tasks: tasks || 0, revenue, pending_orders: pending_orders || 0, overdue_tasks: overdue_tasks || 0 })
    setRecentOrders(ordersData || [])
    setRecentTasks(tasksData || [])
    setLoading(false)
  }

  const statusPill = (s) => {
    const map = { pending: 'pill-gray', in_progress: 'pill-yellow', in_review: 'pill-blue', delivered: 'pill-green', revision: 'pill-purple', cancelled: 'pill-red' }
    return <span className={`pill ${map[s] || 'pill-gray'}`}>{s?.replace('_', ' ')}</span>
  }

  const formatDate = (d) => d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—'
  const isOverdue = (d) => d && new Date(d) < new Date()

  const metrics = [
    { label: 'Total Clients', value: stats.clients, icon: Users, color: '#00e5a0', to: '/clients' },
    { label: 'Total Orders', value: stats.orders, icon: ShoppingBag, color: '#3d8ef0', to: '/orders' },
    { label: 'Outreach Leads', value: stats.outreach, icon: Mail, color: '#a855f7', to: '/outreach' },
    { label: 'Pipeline Deals', value: stats.deals, icon: TrendingUp, color: '#ffa502', to: '/pipeline' },
    { label: 'Open Tasks', value: stats.tasks, icon: CheckSquare, color: '#ff4757', to: '/tasks' },
    { label: 'Revenue Earned', value: `$${stats.revenue.toLocaleString()}`, icon: FileText, color: '#00e5a0', to: '/invoices' },
    { label: 'Active Orders', value: stats.pending_orders, icon: Clock, color: '#ffa502', to: '/orders' },
    { label: 'Overdue Tasks', value: stats.overdue_tasks, icon: AlertCircle, color: '#ff4757', to: '/tasks' },
  ]

  if (loading) return (
    <div className="loading-screen">
      <div className="spinner"></div>
      <div style={{ fontSize: 11, color: 'var(--text3)', fontFamily: 'Space Mono, monospace' }}>LOADING...</div>
    </div>
  )

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Dashboard</div>
          <div className="page-subtitle">// thread-house-design · operations</div>
        </div>
        <button className="btn btn-primary" onClick={() => navigate('/orders')}>+ New Order</button>
      </div>

      <div className="metrics-grid">
        {metrics.map(({ label, value, icon: Icon, color, to }) => (
          <div
            key={label}
            className="metric-card"
            style={{ '--accent-color': color, cursor: 'pointer' }}
            onClick={() => navigate(to)}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <div className="metric-label">{label}</div>
              <div style={{ width: 28, height: 28, borderRadius: 8, background: color + '18', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Icon size={14} color={color} />
              </div>
            </div>
            <div className="metric-value">{value}</div>
          </div>
        ))}
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div className="card-title">Recent Orders</div>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/orders')}>View all →</button>
          </div>
          <div className="table-wrap">
            {recentOrders.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">📦</div>
                <div className="empty-state-title">No orders yet</div>
                <div className="empty-state-text">Add your first order</div>
              </div>
            ) : (
              <table>
                <thead>
                  <tr><th>Client</th><th>Service</th><th>Price</th><th>Status</th><th>Due</th></tr>
                </thead>
                <tbody>
                  {recentOrders.map(o => (
                    <tr key={o.id} style={{ cursor: 'pointer' }} onClick={() => navigate('/orders')}>
                      <td>
                        <div className="font-medium" style={{ color: 'var(--text)' }}>{o.clients?.name || '—'}</div>
                        <div className="text-sm text-muted">{o.title}</div>
                      </td>
                      <td><span className="pill pill-gray">{o.service_type?.replace('_', ' ')}</span></td>
                      <td className="font-medium" style={{ color: 'var(--primary)', fontFamily: 'Space Mono, monospace' }}>${o.price}</td>
                      <td>{statusPill(o.status)}</td>
                      <td style={{ color: isOverdue(o.due_date) && o.status !== 'delivered' ? 'var(--danger)' : 'var(--text3)', fontSize: 11, fontFamily: 'Space Mono, monospace' }}>
                        {formatDate(o.due_date)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">Upcoming Tasks</div>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/tasks')}>View all →</button>
          </div>
          <div style={{ padding: '4px 0' }}>
            {recentTasks.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">✅</div>
                <div className="empty-state-title">All clear</div>
                <div className="empty-state-text">No pending tasks</div>
              </div>
            ) : recentTasks.map(t => (
              <div
                key={t.id}
                style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 20px', borderBottom: '1px solid var(--border)', cursor: 'pointer', transition: 'background 0.15s' }}
                onClick={() => navigate('/tasks')}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--surface2)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                <div style={{
                  width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
                  background: t.priority === 'urgent' ? 'var(--danger)' : t.priority === 'high' ? 'var(--warning)' : 'var(--primary)',
                  boxShadow: t.priority === 'urgent' ? '0 0 6px var(--danger)' : t.priority === 'high' ? '0 0 6px var(--warning)' : '0 0 6px var(--primary)'
                }}></div>
                <div style={{ flex: 1 }}>
                  <div className="font-medium" style={{ fontSize: 13, color: 'var(--text)' }}>{t.title}</div>
                  <div className="text-sm text-muted" style={{ textTransform: 'capitalize', fontSize: 11 }}>{t.priority} priority</div>
                </div>
                <div style={{ fontSize: 11, fontFamily: 'Space Mono, monospace', color: isOverdue(t.due_date) ? 'var(--danger)' : 'var(--text3)', fontWeight: isOverdue(t.due_date) ? 600 : 400 }}>
                  {t.due_date ? formatDate(t.due_date) : '—'}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
