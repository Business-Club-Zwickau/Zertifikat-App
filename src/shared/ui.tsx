import { useEffect, type ReactNode } from 'react'
import { APP_NAME } from '../../supabase/functions/_shared/club'

const ICONS = {
  start: 'M3 11 12 3l9 8v10h-6v-6H9v6H3z',
  events: 'M4 5h16v16H4zM4 10h16M8 2v5M16 2v5',
  points: 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1L3.2 9.4l6.1-.8z',
  club: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20v-1.5a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5V20M16 4.3a3.5 3.5 0 0 1 0 6.4M18 13.8a5 5 0 0 1 3.5 4.7V20',
  manage: 'M4 7h16M4 12h16M4 17h16',
  next: 'M9 5l7 7-7 7',
  back: 'M15 5l-7 7 7 7',
  add: 'M12 5v14M5 12h14',
  share: 'M12 15V3M8 7l4-4 4 4M8 10H5v11h14V10h-3',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 8h3v3H8zM13 8h3v3h-3zM8 13h3v3H8zM14 14h2v2',
}
export type IconName = keyof typeof ICONS

export const Icon = ({ name }: { name: IconName }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d={ICONS[name]} />
  </svg>
)

type PageProps = {
  title: string
  /** One sentence below the title. */
  lead?: ReactNode
  /** The page above this one. */
  back?: { href: string; label: string }
  children?: ReactNode
}

/** Every page starts the same way: back, title, one sentence. */
export function Page({ title, lead, back, children }: PageProps) {
  useEffect(() => {
    const before = document.title
    document.title = `${title} · ${APP_NAME}`
    return () => {
      document.title = before
    }
  }, [title])

  return (
    <>
      {back && (
        <a className="back" href={back.href}>
          <Icon name="back" />
          {back.label}
        </a>
      )}
      <h1>{title}</h1>
      {lead && <p className="lead">{lead}</p>}
      {children}
    </>
  )
}

export const Badge = ({ strong, children }: { strong?: boolean; children: ReactNode }) => (
  <span className={strong ? 'badge strong' : 'badge'}>{children}</span>
)

/** White area for text, figures or a form. */
export const Panel = ({ children }: { children: ReactNode }) => <div className="panel">{children}</div>

/** Rows below each other; without rows it shows "empty". */
export function List({ empty, children }: { empty?: string; children: ReactNode[] }) {
  if (children.length === 0) return empty ? <p className="panel hint">{empty}</p> : null
  return <ul className="list">{children}</ul>
}

type RowProps = {
  title: ReactNode
  detail?: ReactNode
  /** In front, e.g. a date. */
  before?: ReactNode
  /** At the right edge, e.g. points. */
  after?: ReactNode
  /** Below the text: badges or buttons. */
  children?: ReactNode
}

/** With "href" the whole row can be tapped. */
export function Row({ href, title, detail, before, after, children }: RowProps & { href?: string }) {
  const content = (
    <>
      {before}
      <div className="row-main">
        <span className="row-title">{title}</span>
        {detail && <span className="row-detail">{detail}</span>}
        {children}
      </div>
      {after}
    </>
  )
  return (
    <li>
      {href ? (
        <a className="row" href={href}>
          {content}
          <Icon name="next" />
        </a>
      ) : (
        <div className="row">{content}</div>
      )}
    </li>
  )
}

type FoldProps = {
  title: string
  startOpen?: boolean
  /** For creating something new. */
  add?: boolean
  children: ReactNode
}

/** A part that opens on a tap. Only the first "startOpen" counts, saving does not close it. */
export function Fold({ title, startOpen, add, children }: FoldProps) {
  return (
    <details
      className={add ? 'fold add' : 'fold'}
      ref={(element) => {
        if (element && startOpen && !element.dataset.ready) element.open = true
        if (element) element.dataset.ready = 'yes'
      }}
    >
      <summary>
        {title}
        <Icon name={add ? 'add' : 'next'} />
      </summary>
      {children}
    </details>
  )
}
