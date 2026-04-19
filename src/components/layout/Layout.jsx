import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import toast from 'react-hot-toast'
import {
  LayoutDashboard, Users, ShoppingBag, Mail, TrendingUp, CheckSquare, FileText, LogOut
} from 'lucide-react'

const nav = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/clients', label: 'Clients', icon: Users },
  { to: '/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/outreach', label: 'Cold Outreach', icon: Mail },
  { to: '/pipeline', label: 'Pipeline', icon: TrendingUp },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare },
  { to: '/invoices', label: 'Invoices', icon: FileText },
]

export default function Layout() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const initials = user?.email?.slice(0, 2).toUpperCase() || 'TH'

  const handleSignOut = async () => {
    await signOut()
    toast.success('Signed out')
    navigate('/login')
  }

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <div className="logo-wrap">
            <div className="logo-icon">TH</div>
            <div>
              <div className="logo-name">Thread House</div>
              <div className="logo-sub">Design CRM</div>
            </div>
          </div>
        </div>

        <nav className="nav-section" style={{ flex: 1 }}>
          <div className="nav-label">Menu</div>
          {nav.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
            >
              <Icon size={16} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-card">
            <div className="user-avatar">{initials}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="user-name" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user?.email}
              </div>
              <div className="user-role">Solo Founder</div>
            </div>
            <button className="btn btn-ghost btn-icon" onClick={handleSignOut} title="Sign out">
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </aside>

      <div className="main-content">
        <div className="page-content">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
