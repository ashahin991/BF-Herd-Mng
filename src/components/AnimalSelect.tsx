import type { Animal } from '../types'

interface AnimalSelectProps {
  animals: Animal[]
  value: string
  onChange: (value: string) => void
  id?: string
  placeholder?: string
  disabled?: boolean
}

export default function AnimalSelect({
  animals,
  value,
  onChange,
  id,
  placeholder = 'Select an animal…',
  disabled,
}: AnimalSelectProps) {
  const sorted = animals
    .slice()
    .sort((a, b) => a.tag.localeCompare(b.tag, undefined, { numeric: true }))

  return (
    <select
      id={id}
      className="input"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
    >
      <option value="">{placeholder}</option>
      {sorted.map((animal) => (
        <option key={animal.id} value={animal.id}>
          {animal.tag} — {animal.name || 'Unnamed'}
          {animal.status !== 'active' ? ` (${animal.status})` : ''}
        </option>
      ))}
    </select>
  )
}
