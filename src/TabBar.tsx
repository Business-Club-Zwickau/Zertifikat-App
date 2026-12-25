import { Icon, type IconName } from './shared/ui'

type Tab = { target: string; label: string; icon: IconName }

const TABS: Tab[] = [
  { target: '', label: 'Start', icon: 'start' },
  { target: 'events', label: 'Events', icon: 'events' },
  { target: 'punkte', label: 'Punkte', icon: 'points' },
  { target: 'verein', label: 'Verein', icon: 'club' },
]

type TabBarProps = {
  page: string
  /** Where "Verwalten" leads, for admins and editors. */
  manage?: string
  /** One of the pages behind "Verwalten" is open. */
  managing: boolean
}

/** At the bottom on phones, inside the header on wide screens. */
export function TabBar({ page, manage, managing }: TabBarProps) {
  const link = ({ target, label, icon }: Tab, current: boolean) => (
    <a key={label} href={`#${target}`} aria-current={current ? 'page' : undefined}>
      <Icon name={icon} />
      {label}
    </a>
  )
  return (
    <nav className="tabs" aria-label="Bereiche">
      {TABS.map((tab) => link(tab, tab.target === page))}
      {manage && link({ target: manage, label: 'Verwalten', icon: 'manage' }, managing)}
    </nav>
  )
}
