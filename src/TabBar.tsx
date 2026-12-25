const ICONS = {
  start: 'M3 11 12 3l9 8v10h-6v-6H9v6H3z',
  events: 'M4 5h16v16H4zM4 10h16M8 2v5M16 2v5',
  points: 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1L3.2 9.4l6.1-.8z',
  club: 'M4 21V8l8-5 8 5v13zM9 21v-6h6v6',
  manage: 'M4 7h16M4 12h16M4 17h16',
}

type Tab = { target: string; label: string; icon: keyof typeof ICONS }

const TABS: Tab[] = [
  { target: '', label: 'Start', icon: 'start' },
  { target: 'events', label: 'Events', icon: 'events' },
  { target: 'punkte', label: 'Meine Punkte', icon: 'points' },
  { target: 'verein', label: 'Verein', icon: 'club' },
]
const MANAGE: Tab = { target: 'veranstaltungen', label: 'Verwalten', icon: 'manage' }

/** "managing": one of the pages behind "Verwalten" is open. */
export function TabBar({ page, canManage, managing }: { page: string; canManage: boolean; managing: boolean }) {
  return (
    <nav className="tabs" aria-label="Bereiche">
      {(canManage ? [...TABS, MANAGE] : TABS).map((tab) => {
        const current = tab === MANAGE ? managing : tab.target === page
        return (
          <a key={tab.target} href={`#${tab.target}`} aria-current={current ? 'page' : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={ICONS[tab.icon]} />
            </svg>
            {tab.label}
          </a>
        )
      })}
    </nav>
  )
}
