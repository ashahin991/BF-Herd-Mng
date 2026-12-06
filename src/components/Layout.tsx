import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Baby,
  BarChart3,
  Beef,
  CloudOff,
  HeartPulse,
  LayoutDashboard,
  Menu,
  Milk,
  Scale,
  Settings,
  Wheat,
  X,
} from 'lucide-react'
import { useSettings } from '../settings'

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/animals', label: 'Animals', icon: Beef },
  { to: '/milk', label: 'Milk', icon: Milk },
  { to: '/health', label: 'Health', icon: HeartPulse },
  { to: '/breeding', label: 'Breeding', icon: Baby },
  { to: '/weights', label: 'Weights', icon: Scale },
  { to: '/feed', label: 'Feed & Costs', icon: Wheat },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export default function Layout() {
  const { settings } = useSettings()
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">HB</div>
          <div className="brand-text">
            <div className="brand-name">HerdBook</div>
            <div className="brand-sub">{settings.farmName}</div>
          </div>
          <button
            type="button"
            className="icon-btn sidebar-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="nav">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div className="offline-pill">
            <CloudOff size={14} />
            Works offline
          </div>
          <div className="version">HerdBook v0.1 · data stays on this device</div>
        </div>
      </aside>

      {mobileOpen && (
        <div className="sidebar-scrim" onClick={() => setMobileOpen(false)} aria-hidden="true" />
      )}

      <div className="main">
        <header className="mobile-bar">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>
          <span className="mobile-title">HerdBook</span>
          <span className="mobile-farm">{settings.farmName}</span>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
