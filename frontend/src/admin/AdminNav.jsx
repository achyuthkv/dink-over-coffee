import Logo from '../components/Logo.jsx'

// The organizer sections. Phones reach them from the menu button; on wide
// screens (lg, 1024px+) they're a fixed side navigation, grouped by job.
const I = (d) => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true">{d}</svg>

export const ICONS = {
  schedule: I(<><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></>),
  all: I(<><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" /></>),
  ladders: I(<><circle cx="12" cy="8" r="6" /><path d="M8.21 13.89 7 23l5-3 5 3-1.21-9.12" /></>),
  communities: I(<><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>),
  shop: I(<><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" /><line x1="3" y1="6" x2="21" y2="6" /><path d="M16 10a4 4 0 0 1-8 0" /></>),
  finances: I(<><line x1="12" y1="1" x2="12" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></>),
  upi: I(<><rect x="1" y="4" width="22" height="16" rx="2" ry="2" /><line x1="1" y1="10" x2="23" y2="10" /></>),
  waivers: I(<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /></>),
  venues: I(<><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></>),
  celebrations: I(<><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" /></>),
  security: I(<><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></>),
  logout: I(<><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></>)
}

// id, label, hint (phone menu), group (side nav).
export function navItems(pending) {
  return [
    { id: 'schedule', label: 'Schedule', hint: 'Sessions by day', group: 'Sessions' },
    { id: 'all', label: 'All sessions', hint: 'Every session, past and upcoming', group: 'Sessions' },
    { id: 'ladders', label: 'DUPR Ladder', hint: 'Fixtures and live scores', group: 'Play' },
    { id: 'communities', label: 'Communities', hint: pending ? `${pending} waiting for approval` : 'Approve groups running their own ladders', group: 'Play', badge: pending || null },
    { id: 'shop', label: 'Shop orders', hint: 'View, ship and manage orders', group: 'Money' },
    { id: 'finances', label: 'Finances', hint: 'Revenue and expenses', group: 'Money' },
    { id: 'upi', label: 'Payment methods', hint: 'UPI accounts for checkout', group: 'Money' },
    { id: 'waivers', label: 'Waivers', hint: 'Signed liability waivers', group: 'Records' },
    { id: 'venues', label: 'Venues', hint: 'Court locations', group: 'Records' },
    { id: 'celebrations', label: 'Holiday themes', hint: 'Festive effects and wishes on the site', group: 'Site' },
    { id: 'security', label: 'Security', hint: 'Auto-lock and biometric unlock', group: 'Records' }
  ]
}

export default function AdminNav({ view, onGo, pending, onLogout }) {
  const items = navItems(pending)
  const groups = [...new Set(items.map(i => i.group))]
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-border bg-surface lg:flex" aria-label="Organizer sections">
      <a href="/" className="flex items-center gap-2.5 px-6 pb-5 pt-6 text-primary" aria-label="Dink Over Coffee home">
        <Logo variant="mark" className="h-9 w-9 shrink-0" />
        <span className="min-w-0">
          <span className="block text-sm font-extrabold leading-tight">Dink Over Coffee</span>
          <span className="block text-xs text-muted">Organizer</span>
        </span>
      </a>
      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        {groups.map(g => (
          <div key={g} className="mt-4 first:mt-0">
            <p className="mb-1 px-3 text-[11px] font-bold uppercase tracking-[0.1em] text-muted">{g}</p>
            <ul className="space-y-0.5">
              {items.filter(i => i.group === g).map(i => {
                const on = view === i.id
                return (
                  <li key={i.id}>
                    <button type="button" onClick={() => onGo(i.id)} aria-current={on ? 'page' : undefined}
                      className={`flex min-h-[40px] w-full items-center gap-3 rounded-full px-3 text-left text-sm font-semibold transition ${on ? 'bg-interactive text-inverse' : 'text-primary hover:bg-surface-alt'}`}>
                      <span className={on ? '' : 'text-secondary'}>{ICONS[i.id]}</span>
                      <span className="min-w-0 flex-1 truncate">{i.label}</span>
                      {i.badge && <span className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${on ? 'bg-inverse/20' : 'bg-error text-white'}`} aria-label={`${i.badge} waiting`}>{i.badge}</span>}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-border p-3">
        <button type="button" onClick={onLogout} className="flex min-h-[40px] w-full items-center gap-3 rounded-full px-3 text-left text-sm font-semibold text-muted transition hover:bg-surface-alt">
          {ICONS.logout}Log out
        </button>
      </div>
    </aside>
  )
}
