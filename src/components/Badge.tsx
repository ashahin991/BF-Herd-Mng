import type { ReactNode } from 'react'
import type { AnimalStatus } from '../types'

export type BadgeTone = 'green' | 'amber' | 'red' | 'blue' | 'gray' | 'purple'

export default function Badge({
  tone = 'gray',
  children,
}: {
  tone?: BadgeTone
  children: ReactNode
}) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}

export function statusTone(status: AnimalStatus): BadgeTone {
  switch (status) {
    case 'active':
      return 'green'
    case 'sold':
      return 'blue'
    case 'culled':
      return 'amber'
    case 'dead':
      return 'red'
    default:
      return 'gray'
  }
}
