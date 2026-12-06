import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Baby, CalendarDays, Download, Pencil, Plus, Trash2 } from 'lucide-react'
import { db, newId } from '../db/db'
import type {
  Animal,
  BreedingMethod,
  BreedingRecord,
  BreedingType,
  PregnancyResult,
} from '../types'
import {
  BREEDING_METHODS,
  BREEDING_TYPES,
  PREGNANCY_RESULTS,
} from '../constants'
import { addDays, formatDate, todayISO } from '../utils/date'
import { downloadCSV, stamp } from '../utils/backup'
import { computeReproState, GESTATION_DAYS, upcomingCalvings } from '../utils/repro'
import PageHeader from '../components/PageHeader'
import EmptyState from '../components/EmptyState'
import AnimalSelect from '../components/AnimalSelect'
import AnimalLabel from '../components/AnimalLabel'
import Badge, { type BadgeTone } from '../components/Badge'
import Field from '../components/Field'
import Modal from '../components/Modal'

interface BreedingForm {
  date: string
  animalId: string
  type: BreedingType
  method: BreedingMethod
  bullOrSemen: string
  result: PregnancyResult
  expectedCalving: string
  calfDetails: string
  notes: string
}

const newForm = (animalId = ''): BreedingForm => ({
  date: todayISO(),
  animalId,
  type: 'insemination',
  method: 'ai',
  bullOrSemen: '',
  result: 'unknown',
  expectedCalving: '',
  calfDetails: '',
  notes: '',
})

const typeTone = (type: BreedingType): BadgeTone => {
  switch (type) {
    case 'service':
    case 'insemination':
      return 'blue'
    case 'pregnancy_check':
      return 'purple'
    case 'calving':
      return 'green'
    case 'heat':
      return 'amber'
    case 'abortion':
      return 'red'
    default:
      return 'gray'
  }
}

export default function BreedingPage() {
  const today = todayISO()
  const [from, setFrom] = useState(addDays(today, -179))
  const [to, setTo] = useState(today)
  const [animalFilter, setAnimalFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')

  const [params, setParams] = useSearchParams()
  const [initialAnimal] = useState(() => params.get('animal') ?? '')
  const [formOpen, setFormOpen] = useState(() => params.get('new') !== null)
  const [editing, setEditing] = useState<BreedingRecord | null>(null)
  const [form, setForm] = useState<BreedingForm>(newForm(initialAnimal))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (params.toString()) setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const animals = useLiveQuery(() => db.animals.toArray(), [], [] as Animal[])
  const records = useLiveQuery(
    () =>
      db.breeding
        .where('date')
        .between(from || '0000-01-01', to || '9999-12-31', true, true)
        .toArray(),
    [from, to],
    [] as BreedingRecord[],
  )
  const allBreeding = useLiveQuery(() => db.breeding.toArray(), [], [] as BreedingRecord[])

  const animalById = new Map(animals.map((animal) => [animal.id, animal]))
  const filtered = records
    .filter((record) => {
      if (animalFilter !== 'all' && record.animalId !== animalFilter) return false
      if (typeFilter !== 'all' && record.type !== typeFilter) return false
      return true
    })
    .sort((a, b) => b.date.localeCompare(a.date))

  const byAnimal = new Map<string, BreedingRecord[]>()
  for (const record of allBreeding) {
    const list = byAnimal.get(record.animalId) ?? []
    list.push(record)
    byAnimal.set(record.animalId, list)
  }

  let pregnantCount = 0
  let bredCount = 0
  let openCount = 0
  for (const animal of animals) {
    if (animal.status !== 'active' || animal.sex !== 'female') continue
    const state = computeReproState(byAnimal.get(animal.id) ?? [])
    if (state.status === 'pregnant') pregnantCount += 1
    if (state.status === 'bred') bredCount += 1
    if (state.status === 'open') openCount += 1
  }

  const calvings = upcomingCalvings(animals, allBreeding, 60)
  const femaleAnimals = animals.filter((animal) => animal.sex === 'female')

  const showService = form.type === 'service' || form.type === 'insemination'
  const showCheck = form.type === 'pregnancy_check'
  const showCalving = form.type === 'calving'

  const openNew = () => {
    setEditing(null)
    setForm(newForm(initialAnimal))
    setError('')
    setFormOpen(true)
  }

  const openEdit = (record: BreedingRecord) => {
    setEditing(record)
    setForm({
      date: record.date,
      animalId: record.animalId,
      type: record.type,
      method: record.method ?? 'ai',
      bullOrSemen: record.bullOrSemen ?? '',
      result: record.result ?? 'unknown',
      expectedCalving: record.expectedCalving ?? '',
      calfDetails: record.calfDetails ?? '',
      notes: record.notes ?? '',
    })
    setError('')
    setFormOpen(true)
  }

  const closeForm = () => {
    setFormOpen(false)
    setEditing(null)
    setError('')
  }

  const changeType = (type: BreedingType) => {
    setForm((previous) => ({
      ...previous,
      type,
      method:
        type === 'insemination' ? 'ai' : type === 'service' ? 'natural' : previous.method,
    }))
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!form.animalId) {
      setError('Choose the animal this breeding event belongs to.')
      return
    }
    if (!form.date) {
      setError('Choose the date of the breeding event.')
      return
    }
    setSaving(true)
    try {
      const payload = {
        date: form.date,
        animalId: form.animalId,
        type: form.type,
        method: showService ? form.method : undefined,
        bullOrSemen: showService ? form.bullOrSemen.trim() || undefined : undefined,
        result: showCheck ? form.result : undefined,
        expectedCalving:
          showService || showCheck ? form.expectedCalving || undefined : undefined,
        calfDetails: showCalving ? form.calfDetails.trim() || undefined : undefined,
        notes: form.notes.trim() || undefined,
      }
      if (editing) {
        await db.breeding.update(editing.id, payload)
      } else {
        await db.breeding.add({ id: newId(), createdAt: new Date().toISOString(), ...payload })
      }
      closeForm()
    } finally {
      setSaving(false)
    }
  }

  const exportRecords = () => {
    downloadCSV(
      `herdbook-breeding-${stamp()}.csv`,
      filtered.map((record) => {
        const animal = animalById.get(record.animalId)
        return {
          Date: record.date,
          Tag: animal?.tag ?? '',
          Name: animal?.name ?? '',
          Event: record.type,
          Method: record.method ?? '',
          'Bull / semen': record.bullOrSemen ?? '',
          Result: record.result ?? '',
          'Expected calving': record.expectedCalving ?? '',
          'Calf details': record.calfDetails ?? '',
          Notes: record.notes ?? '',
        }
      }),
    )
  }

  const typeLabel = (value: string) =>
    BREEDING_TYPES.find((item) => item.value === value)?.label ?? value
  const methodLabel = (value?: string) =>
    BREEDING_METHODS.find((item) => item.value === value)?.label ?? '—'
  const resultLabel = (value?: string) =>
    PREGNANCY_RESULTS.find((item) => item.value === value)?.label ?? '—'

  return (
    <div className="page">
      <PageHeader
        title="Breeding & reproduction"
        subtitle="Heats, services, pregnancy checks and calvings"
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={exportRecords}>
              <Download size={16} /> Export CSV
            </button>
            <button type="button" className="btn btn-primary" onClick={openNew}>
              <Plus size={16} /> Add event
            </button>
          </>
        }
      />

      <div className="stat-grid stat-grid-small">
        <div className="mini-card">
          <span className="mini-label">Confirmed pregnant</span>
          <strong>{pregnantCount}</strong>
          <span className="mini-sub">Active females</span>
        </div>
        <div className="mini-card">
          <span className="mini-label">Awaiting check</span>
          <strong>{bredCount}</strong>
          <span className="mini-sub">Bred, not confirmed</span>
        </div>
        <div className="mini-card">
          <span className="mini-label">Open</span>
          <strong>{openCount}</strong>
          <span className="mini-sub">Not currently pregnant</span>
        </div>
        <div className="mini-card">
          <span className="mini-label">Due in 60 days</span>
          <strong>{calvings.length}</strong>
          <span className="mini-sub">Expected calvings</span>
        </div>
      </div>

      {calvings.length > 0 && (
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Upcoming calvings</h2>
              <p>Expected within the next 60 days</p>
            </div>
          </div>
          <div className="calving-list">
            {calvings.slice(0, 8).map((calving) => (
              <div className="calving-item" key={calving.animal.id}>
                <CalendarDays size={17} />
                <div className="calving-main">
                  <AnimalLabel animal={calving.animal} />
                  <div className="sub-text">Due {formatDate(calving.dueDate)}</div>
                </div>
                <Badge tone={calving.days <= 14 ? 'amber' : 'blue'}>
                  {calving.days === 0 ? 'Today' : `${calving.days} days`}
                </Badge>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="toolbar card">
        <label className="compact-field">
          <span>From</span>
          <input type="date" className="input" value={from} onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label className="compact-field">
          <span>To</span>
          <input type="date" className="input" value={to} onChange={(event) => setTo(event.target.value)} />
        </label>
        <label className="compact-field">
          <span>Animal</span>
          <AnimalSelect
            animals={animals}
            value={animalFilter === 'all' ? '' : animalFilter}
            onChange={(value) => setAnimalFilter(value || 'all')}
            placeholder="All animals"
          />
        </label>
        <label className="compact-field">
          <span>Event</span>
          <select className="input" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
            <option value="all">All events</option>
            {BREEDING_TYPES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <span className="toolbar-count">{filtered.length} records</span>
      </div>

      <section className="card">
        <div className="card-head">
          <div>
            <h2>Breeding records</h2>
            <p>
              {filtered.length === 0
                ? 'Nothing recorded for these filters'
                : `Showing ${Math.min(filtered.length, 300)} of ${filtered.length}`}
            </p>
          </div>
        </div>
        {filtered.length === 0 ? (
          <EmptyState
            icon={Baby}
            title="No breeding records found"
            description="Change the filters or add a new breeding event."
            action={
              <button className="btn btn-primary" onClick={openNew}>
                <Plus size={16} /> Add event
              </button>
            }
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Animal</th>
                  <th>Event</th>
                  <th>Method</th>
                  <th>Bull / semen</th>
                  <th>Result</th>
                  <th>Expected calving</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 300).map((record) => (
                  <tr key={record.id}>
                    <td>{formatDate(record.date)}</td>
                    <td>
                      <AnimalLabel animal={animalById.get(record.animalId)} />
                    </td>
                    <td>
                      <Badge tone={typeTone(record.type)}>{typeLabel(record.type)}</Badge>
                    </td>
                    <td className="muted">{methodLabel(record.method)}</td>
                    <td className="muted">
                      {record.bullOrSemen || record.calfDetails || '—'}
                    </td>
                    <td>{record.result ? resultLabel(record.result) : '—'}</td>
                    <td>
                      {record.expectedCalving ? formatDate(record.expectedCalving) : '—'}
                    </td>
                    <td className="row-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label="Edit breeding record"
                        onClick={() => openEdit(record)}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn danger"
                        aria-label="Delete breeding record"
                        onClick={async () => {
                          if (!window.confirm('Delete this breeding record?')) return
                          await db.breeding.delete(record.id)
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        open={formOpen}
        title={editing ? 'Edit breeding event' : 'Add breeding event'}
        subtitle="Record a heat, service, pregnancy check or calving."
        onClose={closeForm}
        size="lg"
      >
        <form className="form" onSubmit={submit}>
          <div className="form-body">
            {error && <div className="form-error">{error}</div>}
            <div className="form-grid">
              <Field label="Date" htmlFor="breeding-date" required>
                <input
                  id="breeding-date"
                  type="date"
                  className="input"
                  value={form.date}
                  onChange={(event) => setForm({ ...form, date: event.target.value })}
                />
              </Field>
              <Field label="Animal" htmlFor="breeding-animal" required>
                <AnimalSelect
                  id="breeding-animal"
                  animals={femaleAnimals}
                  value={form.animalId}
                  onChange={(value) => setForm({ ...form, animalId: value })}
                />
              </Field>
              <Field label="Event type" htmlFor="breeding-type" required>
                <select
                  id="breeding-type"
                  className="input"
                  value={form.type}
                  onChange={(event) => changeType(event.target.value as BreedingType)}
                >
                  {BREEDING_TYPES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>

              {showService && (
                <>
                  <Field label="Method" htmlFor="breeding-method">
                    <select
                      id="breeding-method"
                      className="input"
                      value={form.method}
                      onChange={(event) =>
                        setForm({ ...form, method: event.target.value as BreedingMethod })
                      }
                    >
                      {BREEDING_METHODS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Bull / semen" htmlFor="breeding-bull" className="span-2">
                    <input
                      id="breeding-bull"
                      className="input"
                      value={form.bullOrSemen}
                      onChange={(event) => setForm({ ...form, bullOrSemen: event.target.value })}
                      placeholder="Bull name / tag or AI straw reference"
                    />
                  </Field>
                  <Field
                    label="Expected calving"
                    htmlFor="breeding-due"
                    hint={`Typical due date is ${formatDate(addDays(form.date, GESTATION_DAYS))} (${GESTATION_DAYS} days).`}
                  >
                    <input
                      id="breeding-due"
                      type="date"
                      className="input"
                      value={form.expectedCalving}
                      onChange={(event) =>
                        setForm({ ...form, expectedCalving: event.target.value })
                      }
                    />
                  </Field>
                </>
              )}

              {showCheck && (
                <>
                  <Field label="Result" htmlFor="breeding-result">
                    <select
                      id="breeding-result"
                      className="input"
                      value={form.result}
                      onChange={(event) =>
                        setForm({ ...form, result: event.target.value as PregnancyResult })
                      }
                    >
                      {PREGNANCY_RESULTS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Expected calving" htmlFor="breeding-check-due">
                    <input
                      id="breeding-check-due"
                      type="date"
                      className="input"
                      value={form.expectedCalving}
                      onChange={(event) =>
                        setForm({ ...form, expectedCalving: event.target.value })
                      }
                    />
                  </Field>
                </>
              )}

              {showCalving && (
                <Field label="Calf details" htmlFor="breeding-calf" className="span-2">
                  <input
                    id="breeding-calf"
                    className="input"
                    value={form.calfDetails}
                    onChange={(event) => setForm({ ...form, calfDetails: event.target.value })}
                    placeholder="e.g. Heifer calf, unassisted"
                  />
                </Field>
              )}

              <Field label="Notes" htmlFor="breeding-notes" className="span-2">
                <textarea
                  id="breeding-notes"
                  className="input"
                  rows={3}
                  value={form.notes}
                  onChange={(event) => setForm({ ...form, notes: event.target.value })}
                  placeholder="Optional notes…"
                />
              </Field>
            </div>
          </div>
          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={closeForm}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Add event'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
