import type { ReactNode } from 'react'

interface Props {
  title: string
  /** One line saying the section's current state, readable while folded. */
  summary: string
  tone?: 'ok' | 'warn'
  defaultOpen?: boolean
  children: ReactNode
}

// Settings sections that learners set once and rarely revisit fold to a
// title plus a status line, so the page stays short. The summary must carry
// any state worth noticing (e.g. sync not set up), because folded content
// is easy to miss.
export function SettingsFold({ title, summary, tone, defaultOpen, children }: Props) {
  return (
    <details className="settings-fold" open={defaultOpen}>
      <summary>
        <span className="settings-fold-text">
          <strong>{title}</strong>
          <small className={tone}>{summary}</small>
        </span>
      </summary>
      <div className="settings-fold-body">{children}</div>
    </details>
  )
}
