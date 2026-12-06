import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Beef, Download, Plus, Search, Tags } from 'lucide-react'
import { db } from '../db/db'
import type { Animal } from '../types'
import { ANIMAL_CATEGORIES, ANIMAL_STATUSES } from '../constants'
import { useSettings } from '../settings'
import { ageString } from '../utils/date'
import { initials } from '../utils/format'
import { downloadCSV, stamp } from '../utils/backup'
import Badge, { statusTone } from '../components/Badge'
import EmptyState from '../components/EmptyState'
import Modal from '../components/Modal'
import PageHeader from '../components/PageHeader'
import SubCategoryManager from '../components/SubCategoryManager'
import AnimalFormModal from '../components/AnimalFormModal'

export default function Animals() {
  const animals = useLiveQuery(() => db.animals.toArray(), [], [] as Animal[])
  const { settings } = useSettings()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [category, setCategory] = useState('all')
  const [subCategory, setSubCategory] = useState('all')
  const [formOpen, setFormOpen] = useState(false)
  const [manageOpen, setManageOpen] = useState(false)
  const [params, setParams] = useSearchParams()

  useEffect(() => {
    if (params.get('new')) {
      setFormOpen(true)
      setParams({}, { replace: true })
    }
    // Only react to the initial query string.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const animalById = new Map(animals.map((animal) => [animal.id, animal]))
  const query = search.trim().toLowerCase()
  const subCategoryOptions = Array.from(
    new Set(
      [...settings.subCategories, ...animals.map((animal) => animal.subCategory ?? '')].filter(
        Boolean,
      ),
    ),
  ).sort((a, b) => a.localeCompare(b))

  const filtered = animals
    .filter((animal) => {
      if (query) {
        const haystack =
          `${animal.tag} ${animal.name ?? ''} ${animal.breed} ${animal.subCategory ?? ''} ${animal.penNumber ?? ''}`.toLowerCase()
        if (!haystack.includes(query)) return false
      }
      if (status !== 'all' && animal.status !== status) return false
      if (category !== 'all' && animal.category !== category) return false
      if (subCategory !== 'all' && (animal.subCategory ?? '') !== subCategory) return false
      return true
    })
    .sort((a, b) => a.tag.localeCompare(b.tag, undefined, { numeric: true }))

  const exportAnimals = () => {
    downloadCSV(
      `herdbook-animals-${stamp()}.csv`,
      animals.map((animal) => ({
        Tag: animal.tag,
        Name: animal.name ?? '',
        Sex: animal.sex,
        Category: animal.category,
        'Sub-category': animal.subCategory ?? '',
        'Pen number': animal.penNumber ?? '',
        Breed: animal.breed,
        'Birth date': animal.birthDate ?? '',
        Status: animal.status,
        Dam: animal.damId ? animalById.get(animal.damId)?.tag ?? '' : '',
        Sire: animal.sireId ? animalById.get(animal.sireId)?.tag ?? '' : '',
        Notes: animal.notes ?? '',
      })),
    )
  }

  const categoryLabel = (value: string) =>
    ANIMAL_CATEGORIES.find((item) => item.value === value)?.label ?? value
  const statusLabel = (value: string) =>
    ANIMAL_STATUSES.find((item) => item.value === value)?.label ?? value

  return (
    <div className="page">
      <PageHeader
        title="Animals"
        subtitle={`${animals.length} animal${animals.length === 1 ? '' : 's'} in the registry`}
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setManageOpen(true)}>
              <Tags size={16} /> Sub-categories
            </button>
            <button type="button" className="btn btn-ghost" onClick={exportAnimals}>
              <Download size={16} /> Export CSV
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setFormOpen(true)}>
              <Plus size={16} /> Add animal
            </button>
          </>
        }
      />

      <div className="toolbar card">
        <div className="search-box">
          <Search size={16} />
          <input
            className="input"
            placeholder="Search tag, name, breed or pen"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <select className="input" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="all">All statuses</option>
          {ANIMAL_STATUSES.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <select
          className="input"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        >
          <option value="all">All categories</option>
          {ANIMAL_CATEGORIES.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <select
          className="input"
          value={subCategory}
          onChange={(event) => setSubCategory(event.target.value)}
        >
          <option value="all">All sub-categories</option>
          {subCategoryOptions.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <span className="toolbar-count">
          {filtered.length} of {animals.length}
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Beef}
            title={animals.length === 0 ? 'No animals yet' : 'No animals match these filters'}
            description={
              animals.length === 0
                ? 'Add your first animal to start building the herd registry.'
                : 'Try a different search term, status or category.'
            }
            action={
              animals.length === 0 ? (
                <button className="btn btn-primary" onClick={() => setFormOpen(true)}>
                  <Plus size={16} /> Add animal
                </button>
              ) : (
                <button
                  className="btn btn-ghost"
                  onClick={() => {
                    setSearch('')
                    setStatus('all')
                    setCategory('all')
                    setSubCategory('all')
                  }}
                >
                  Clear filters
                </button>
              )
            }
          />
        </div>
      ) : (
        <div className="animal-grid">
          {filtered.map((animal) => {
            const dam = animal.damId ? animalById.get(animal.damId) : undefined
            return (
              <Link to={`/animals/${animal.id}`} key={animal.id} className="animal-card">
                <div className="animal-photo">
                  {animal.photo ? (
                    <img src={animal.photo} alt={animal.name || animal.tag} />
                  ) : (
                    <span>{initials(animal.name || animal.tag)}</span>
                  )}
                </div>
                <div className="animal-info">
                  <div className="animal-card-top">
                    <span className="tag-chip">{animal.tag}</span>
                    <Badge tone={statusTone(animal.status)}>{statusLabel(animal.status)}</Badge>
                  </div>
                  <h3>{animal.name || 'Unnamed'}</h3>
                  <div className="animal-meta">
                    {animal.subCategory && (
                      <>
                        <span className="subcat-chip">{animal.subCategory}</span> ·{' '}
                      </>
                    )}
                    {animal.breed || 'Breed not set'} · {categoryLabel(animal.category)} ·{' '}
                    {animal.sex === 'female' ? 'Female' : 'Male'}
                  </div>
                  <div className="animal-foot">
                    <span>{ageString(animal.birthDate)}</span>
                    {animal.penNumber && <span>Pen {animal.penNumber}</span>}
                    {dam && <span>Dam {dam.tag}</span>}
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      )}

      <AnimalFormModal
        open={formOpen}
        animal={null}
        animals={animals}
        onClose={() => setFormOpen(false)}
      />

      <Modal
        open={manageOpen}
        title="Sub-categories"
        subtitle="Add, rename or remove the groups available for animals."
        onClose={() => setManageOpen(false)}
      >
        <SubCategoryManager />
      </Modal>
    </div>
  )
}
