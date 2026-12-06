import { useEffect, useState, type FormEvent } from 'react'
import { Beef, ImagePlus, Trash2 } from 'lucide-react'
import { db, newId } from '../db/db'
import type { Animal, AnimalCategory, AnimalStatus, Sex } from '../types'
import { ANIMAL_CATEGORIES, ANIMAL_STATUSES, SEXES } from '../constants'
import { useSettings } from '../settings'
import { fileToDataUrl } from '../utils/image'
import Modal from './Modal'
import Field from './Field'

interface AnimalFormModalProps {
  open: boolean
  animal: Animal | null
  animals: Animal[]
  onClose: () => void
  onSaved?: (animal: Animal) => void
}

interface AnimalForm {
  tag: string
  name: string
  sex: Sex
  category: AnimalCategory
  subCategory: string
  penNumber: string
  breed: string
  birthDate: string
  damId: string
  sireId: string
  status: AnimalStatus
  notes: string
  photo: string
}

const emptyForm: AnimalForm = {
  tag: '',
  name: '',
  sex: 'female',
  category: 'cow',
  subCategory: '',
  penNumber: '',
  breed: '',
  birthDate: '',
  damId: '',
  sireId: '',
  status: 'active',
  notes: '',
  photo: '',
}

function fromAnimal(animal: Animal): AnimalForm {
  return {
    tag: animal.tag,
    name: animal.name ?? '',
    sex: animal.sex,
    category: animal.category,
    subCategory: animal.subCategory ?? '',
    penNumber: animal.penNumber ?? '',
    breed: animal.breed,
    birthDate: animal.birthDate ?? '',
    damId: animal.damId ?? '',
    sireId: animal.sireId ?? '',
    status: animal.status,
    notes: animal.notes ?? '',
    photo: animal.photo ?? '',
  }
}

export default function AnimalFormModal({
  open,
  animal,
  animals,
  onClose,
  onSaved,
}: AnimalFormModalProps) {
  const [form, setForm] = useState<AnimalForm>(emptyForm)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const { settings } = useSettings()

  useEffect(() => {
    if (!open) return
    setForm(animal ? fromAnimal(animal) : emptyForm)
    setError('')
  }, [open, animal])

  const set = <K extends keyof AnimalForm>(key: K, value: AnimalForm[K]) => {
    setForm((previous) => ({ ...previous, [key]: value }))
  }

  const handlePhoto = async (file: File | undefined) => {
    if (!file) return
    try {
      const dataUrl = await fileToDataUrl(file)
      set('photo', dataUrl)
      setError('')
    } catch (photoError) {
      setError(photoError instanceof Error ? photoError.message : 'Could not process the photo.')
    }
  }

  const handleSex = (sex: Sex) => {
    setForm((previous) => {
      let category = previous.category
      if (sex === 'male' && (category === 'cow' || category === 'heifer')) category = 'bull'
      if (sex === 'female' && (category === 'bull' || category === 'steer')) category = 'cow'
      return { ...previous, sex, category }
    })
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const tag = form.tag.trim()
    if (!tag) {
      setError('An ear tag or animal ID is required.')
      return
    }
    const duplicate = animals.some(
      (item) =>
        item.id !== animal?.id && item.tag.trim().toLowerCase() === tag.toLowerCase(),
    )
    if (duplicate) {
      setError(`Tag "${tag}" is already used by another animal.`)
      return
    }

    setSaving(true)
    try {
      const now = new Date().toISOString()
      const payload = {
        tag,
        name: form.name.trim() || undefined,
        sex: form.sex,
        category: form.category,
        subCategory: form.subCategory.trim() || undefined,
        penNumber: form.penNumber.trim() || undefined,
        breed: form.breed.trim(),
        birthDate: form.birthDate || undefined,
        damId: form.damId || undefined,
        sireId: form.sireId || undefined,
        status: form.status,
        notes: form.notes.trim() || undefined,
        photo: form.photo || undefined,
      }

      if (animal) {
        await db.animals.update(animal.id, { ...payload, updatedAt: now })
        onSaved?.({ ...animal, ...payload, updatedAt: now })
      } else {
        const created: Animal = {
          id: newId(),
          createdAt: now,
          updatedAt: now,
          ...payload,
        }
        await db.animals.add(created)
        onSaved?.(created)
      }
      onClose()
    } finally {
      setSaving(false)
    }
  }

  const females = animals.filter(
    (item) => item.sex === 'female' && item.id !== animal?.id,
  )
  const males = animals.filter((item) => item.sex === 'male' && item.id !== animal?.id)
  const subCategoryOptions = Array.from(
    new Set(
      [
        ...settings.subCategories,
        ...animals.map((item) => item.subCategory ?? ''),
        form.subCategory,
      ].filter(Boolean),
    ),
  ).sort((a, b) => a.localeCompare(b))

  return (
    <Modal
      open={open}
      title={animal ? 'Edit animal' : 'New animal'}
      subtitle={
        animal
          ? `Update the record for ${animal.tag}${animal.name ? ` · ${animal.name}` : ''}.`
          : 'Register a new animal in the herd.'
      }
      onClose={onClose}
      size="lg"
    >
      <form className="form" onSubmit={submit}>
        <div className="form-body">
          {error && <div className="form-error">{error}</div>}

          <div className="photo-field">
            <div className="photo-preview">
              {form.photo ? (
                <img src={form.photo} alt="Animal" />
              ) : (
                <Beef size={30} aria-hidden="true" />
              )}
            </div>
            <div className="photo-actions">
              <label className="btn btn-ghost btn-sm file-btn">
                <ImagePlus size={16} /> Choose photo
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(event) => handlePhoto(event.target.files?.[0])}
                />
              </label>
              {form.photo && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => set('photo', '')}
                >
                  <Trash2 size={16} /> Remove
                </button>
              )}
              <p className="field-hint">Optional. Photos are resized and kept on this device.</p>
            </div>
          </div>

          <div className="form-grid">
            <Field label="Tag / ID" htmlFor="animal-tag" required>
              <input
                id="animal-tag"
                className="input"
                value={form.tag}
                onChange={(event) => set('tag', event.target.value)}
                placeholder="e.g. 1001"
                autoFocus
              />
            </Field>
            <Field label="Name" htmlFor="animal-name">
              <input
                id="animal-name"
                className="input"
                value={form.name}
                onChange={(event) => set('name', event.target.value)}
                placeholder="e.g. Bella"
              />
            </Field>

            <Field label="Sex" htmlFor="animal-sex" required>
              <select
                id="animal-sex"
                className="input"
                value={form.sex}
                onChange={(event) => handleSex(event.target.value as Sex)}
              >
                {SEXES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Category" htmlFor="animal-category" required>
              <select
                id="animal-category"
                className="input"
                value={form.category}
                onChange={(event) => set('category', event.target.value as AnimalCategory)}
              >
                {ANIMAL_CATEGORIES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label="Sub-category"
              htmlFor="animal-subcategory"
              hint="Manage the list from the Animals page."
            >
              <select
                id="animal-subcategory"
                className="input"
                value={form.subCategory}
                onChange={(event) => set('subCategory', event.target.value)}
              >
                <option value="">Not set</option>
                {subCategoryOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Pen number" htmlFor="animal-pen" hint="Shed, barn or pen the animal lives in.">
              <input
                id="animal-pen"
                className="input"
                value={form.penNumber}
                onChange={(event) => set('penNumber', event.target.value)}
                placeholder="e.g. A12"
              />
            </Field>
            <Field label="Breed" htmlFor="animal-breed">
              <input
                id="animal-breed"
                className="input"
                value={form.breed}
                onChange={(event) => set('breed', event.target.value)}
                placeholder="e.g. Holstein"
              />
            </Field>
            <Field label="Birth date" htmlFor="animal-birth">
              <input
                id="animal-birth"
                type="date"
                className="input"
                value={form.birthDate}
                onChange={(event) => set('birthDate', event.target.value)}
              />
            </Field>

            <Field label="Status" htmlFor="animal-status">
              <select
                id="animal-status"
                className="input"
                value={form.status}
                onChange={(event) => set('status', event.target.value as AnimalStatus)}
              >
                {ANIMAL_STATUSES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Dam (mother)" htmlFor="animal-dam" hint="Female parent, if recorded.">
              <select
                id="animal-dam"
                className="input"
                value={form.damId}
                onChange={(event) => set('damId', event.target.value)}
              >
                <option value="">Unknown</option>
                {females.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.tag} — {item.name || 'Unnamed'}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Sire (father)" htmlFor="animal-sire" hint="Male parent, if recorded.">
              <select
                id="animal-sire"
                className="input"
                value={form.sireId}
                onChange={(event) => set('sireId', event.target.value)}
              >
                <option value="">Unknown</option>
                {males.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.tag} — {item.name || 'Unnamed'}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Notes" htmlFor="animal-notes" className="span-2">
              <textarea
                id="animal-notes"
                className="input"
                rows={3}
                value={form.notes}
                onChange={(event) => set('notes', event.target.value)}
                placeholder="Temperament, markings, feeding notes…"
              />
            </Field>
          </div>
        </div>

        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : animal ? 'Save changes' : 'Add animal'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
