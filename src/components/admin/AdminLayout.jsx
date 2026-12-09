import { NavLink, Outlet, Link } from 'react-router-dom'
import {
  LayoutDashboard, Package, ShoppingCart, Boxes, Users, Wallet, Store,
} from 'lucide-react'

const navItems = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingCart },
  { to: '/admin/inventory', label: 'Inventory', icon: Boxes },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/expenses', label: 'Expenses', icon: Wallet },
]

export default function AdminLayout() {
  return (
    <div className="mx-auto max-w-7xl px-6 py-6 lg:py-10">
      {/* Phone: sticky section switcher, always reachable while scrolling */}
      <nav className="lg:hidden sticky top-[72px] z-30 -mx-6 px-6 py-3 bg-cream border-b border-linen flex gap-1.5 overflow-x-auto">
        <Link
          to="/"
          className="flex items-center gap-2 px-4 py-2.5 text-sm whitespace-nowrap rounded bg-sand text-smoke"
          title="Back to storefront"
        >
          <Store size={16} strokeWidth={1.75} /> Store
        </Link>
        {navItems.map(item => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `flex items-center gap-2 px-4 py-2.5 text-sm whitespace-nowrap rounded ${
                isActive ? 'bg-ink text-white font-semibold' : 'text-smoke'
              }`
            }
          >
            <item.icon size={16} strokeWidth={1.75} />
            {item.label}
          </NavLink>
        ))}
      </nav>

      <p className="lg:hidden text-[11px] text-smoke -mx-6 px-6 mb-3">
        Sandbox demo — changes stay in this browser only and reset when you
        close the tab.
      </p>

      <div className="grid lg:grid-cols-[220px_1fr] gap-6 lg:gap-10 mt-4 lg:mt-0">
        {/* Desktop: sidebar — the sticky wrapper can travel the full column
            height, so the nav stays put at any scroll depth */}
        <aside className="hidden lg:block">
          <div className="lg:sticky lg:top-24">
            <div className="flex items-center justify-between mb-6">
              <h1 className="font-display text-xl">Admin</h1>
              <Link
                to="/"
                className="text-xs text-smoke hover:text-ink flex items-center gap-1"
                title="Back to storefront"
              >
                <Store size={14} /> Store
              </Link>
            </div>
            <nav className="flex flex-col gap-1">
              {navItems.map(item => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2 text-sm rounded ${
                      isActive ? 'bg-ink text-white font-semibold' : 'text-smoke hover:bg-sand'
                    }`
                  }
                >
                  <item.icon size={16} strokeWidth={1.75} />
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <p className="text-[11px] text-smoke leading-relaxed mt-6 px-1">
              Sandbox demo — everything you change here stays in this browser
              only and resets when you close the tab.
            </p>
          </div>
        </aside>

        <div className="min-w-0">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
