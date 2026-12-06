import type { Animal } from '../types'

export default function AnimalLabel({ animal }: { animal?: Animal }) {
  if (!animal) return <span className="muted">Unknown animal</span>
  return (
    <span className="animal-label">
      <span className="tag-chip">{animal.tag}</span>
      {animal.name && <span className="animal-name">{animal.name}</span>}
    </span>
  )
}
