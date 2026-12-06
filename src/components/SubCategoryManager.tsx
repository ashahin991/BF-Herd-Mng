import { useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react'
import { db } from '../db/db'
import { useSettings } from '../settings'
import type { Animal } from '../types'

/**
 * Add, rename and remove the animal sub-categories offered in the animal form.
 * Renaming also updates every animal that uses the old name, and removing
 * clears the value from affected animals so no record points at a missing list entry.
 */
export default function SubCategoryManager() {
  const { settings, update } = useSettings()
  const animals = useLiveQuery(() => db.animals.toArray(), [], [] as Animal[])
  const [newName, setNewName] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [editValue, setEditValue] = useState('')
  const [error, setError] = useState('')

  const list = settings.subCategories
  const usage = (name: string) =>
    animals.filter((animal) => animal.subCategory === name).length
  const duplicate = (name: string, ignore?: string) =>
    list.some((item) => item.toLowerCase() === name.toLowerCase() && item !== ignore)

  const add = (event: FormEvent) => {
    event.preventDefault()
    const name = newName.trim()
    if (!name) {
      setError('Enter a name for the sub-category.')
      return
    }
    if (duplicate(name)) {
      setError(`"${name}" already exists in the list.`)
      return
    }
    update({ subCategories: [...list, name] })
    setNewName('')
    setError('')
  }

  const startEdit = (name: string) => {
    setEditing(name)
    setEditValue(name)
    setError('')
  }

  const cancelEdit = () => {
    setEditing(null)
    setEditValue('')
    setError('')
  }

  const saveEdit = async (oldName: string) => {
    const name = editValue.trim()
    if (!name) {
      setError('Enter a name for the sub-category.')
      return
    }
    if (name !== oldName && duplicate(name)) {
      setError(`"${name}" already exists in the list.`)
      return
    }
    if (name !== oldName) {
      try {
        const now = new Date().toISOString()
        await db.animals
          .filter((animal) => animal.subCategory === oldName)
          .modify({ subCategory: name, updatedAt: now })
      } catch {
        setError('Could not update the animals using this sub-category. Please try again.')
        return
      }
      update({ subCategories: list.map((item) => (item === oldName ? name : item)) })
    }
    cancelEdit()
  }

  const remove = async (name: string) => {
    const count = usage(name)
    const message = count
      ? `Remove "${name}" from the list? ${count} animal${count === 1 ? '' : 's'} will be set to "Not set".`
      : `Remove "${name}" from the list?`
    if (!window.confirm(message)) return
    try {
      if (count) {
        const now = new Date().toISOString()
        await db.animals
          .filter((animal) => animal.subCategory === name)
          .modify({ subCategory: undefined, updatedAt: now })
      }
    } catch {
      setError('Could not update the animals using this sub-category. Please try again.')
      return
    }
    update({ subCategories: list.filter((item) => item !== name) })
    if (editing === name) cancelEdit()
  }

  return (
    <div className="subcat-manager">
      <form className="subcat-add" onSubmit={add}>
        <input
          className="input"
          value={newName}
          onChange={(event) => {
            setNewName(event.target.value)
            setError('')
          }}
          placeholder="Add a sub-category, e.g. Milking"
          aria-label="New sub-category"
        />
        <button type="submit" className="btn btn-primary btn-sm">
          <Plus size={15} /> Add
        </button>
      </form>

      {error && <div className="form-error">{error}</div>}

      {list.length === 0 ? (
        <p className="field-hint">
          No sub-categories yet. Add one above and it will appear in the animal form.
        </p>
      ) : (
        <ul className="subcat-list">
          {list.map((name) => (
            <li key={name} className="subcat-row">
              {editing === name ? (
                <>
                  <input
                    className="input"
                    value={editValue}
                    onChange={(event) => {
                      setEditValue(event.target.value)
                      setError('')
                    }}
                    aria-label={`Rename ${name}`}
                    autoFocus
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        void saveEdit(name)
                      }
                      if (event.key === 'Escape') cancelEdit()
                    }}
                  />
                  <div className="subcat-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Save ${name}`}
                      title="Save"
                      onClick={() => void saveEdit(name)}
                    >
                      <Check size={16} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label="Cancel rename"
                      title="Cancel"
                      onClick={cancelEdit}
                    >
                      <X size={16} />
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <span className="subcat-name">{name}</span>
                  <span className="subcat-count">
                    {usage(name)} animal{usage(name) === 1 ? '' : 's'}
                  </span>
                  <div className="subcat-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Rename ${name}`}
                      title="Rename"
                      onClick={() => startEdit(name)}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      aria-label={`Delete ${name}`}
                      title="Delete"
                      onClick={() => void remove(name)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
