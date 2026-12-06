import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Download, HeartPulse, Pencil, Plus, Trash2 } from 'lucide-react'
import { db, newId } from '../db/db'
import type { Animal, HealthRecord, HealthType } from '../types'
import { HEALTH_TYPES } from '../constants'
import { useSettings } from '../settings'
import { addDays, formatDate, todayISO } from '../utils/date'
import { fmtMoney } from '../utils/format'
import { downloadCSV, stamp } from '../utils/backup'
import PageHeader from '../components/PageHeader'
import EmptyState from '../components/EmptyState'
import AnimalSelect from '../components/AnimalSelect'
import AnimalLabel from '../components/AnimalLabel'
import Badge, { type BadgeTone } from '../components/Badge'
import Field from '../components/Field'
import Modal from '../components/Modal'

interface HealthForm {
  date: string
  animalId: string
  type: HealthType
  description: string
  product: string
  dosage: string
  vet: string
  withdrawalUntil: string
  cost: string
  notes: string
}

const newForm = (animalId = ''): HealthForm => ({
  date: todayISO(),
  animalId,
  type: 'treatment',
  description: '',
  product: '',
  dosage: '',
  vet: '',
  withdrawalUntil: '',
  cost: '',
  notes: '',
})

const typeTone = (type: HealthType): BadgeTone => {
  switch (type) {
    case 'vaccination':
      return 'blue'
    case 'treatment':
      return 'amber'
    case 'illness':
      return 'red'
    case 'checkup':
      return 'green'
    case 'deworming':
      return 'purple'
    case 'surgery':
      return 'red'
    default:
      return 'gray'
  }
}

export default function HealthPage() {
  const today = todayISO()
  const { settings } = useSettings()
  const [from, setFrom] = useState(addDays(today, -179))
  const [to, setTo] = useState(today)
  const [animalFilter, setAnimalFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [onlyWithdrawals, setOnlyWithdrawals] = useState(false)

  const [params, setParams] = useSearchParams()
  const [initialAnimal] = useState(() => params.get('animal') ?? '')
  const [formOpen, setFormOpen] = useState(() => params.get('new') !== null)
  const [editing, setEditing] = useState<HealthRecord | null>(null)
  const [form, setForm] = useState<HealthForm>(newForm(initialAnimal))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (params.toString()) setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const animals = useLiveQuery(() => db.animals.toArray(), [], [] as Animal[])
  const records = useLiveQuery(
    () =>
      db.health
        .where('date')
        .between(from || '0000-01-01', to || '9999-12-31', true, true)
        .toArray(),
    [from, to],
    [] as HealthRecord[],
  )

  const animalById = new Map(animals.map((animal) => [animal.id, animal]))
  const filtered = records
    .filter((record) => {
      if (animalFilter !== 'all' && record.animalId !== animalFilter) return false
      if (typeFilter !== 'all' && record.type !== typeFilter) return false
      if (onlyWithdrawals && !(record.withdrawalUntil && record.withdrawalUntil >= today)) return false
      return true
    })
    .sort((a, b) => b.date.localeCompare(a.date))

  const activeWithdrawals = filtered.filter(
    (record) => record.withdrawalUntil && record.withdrawalUntil >= today,
  ).length
  const treatments = filtered.filter((record) => record.type === 'treatment').length
  const totalCost = filtered.reduce((sum, record) => sum + (record.cost ?? 0), 0)

  const openNew = () => {
    setEditing(null)
    setForm(newForm(initialAnimal))
    setError('')
    setFormOpen(true)
  }

  const openEdit = (record: HealthRecord) => {
    setEditing(record)
    setForm({
      date: record.date,
      animalId: record.animalId,
      type: record.type,
      description: record.description,
      product: record.product ?? '',
      dosage: record.dosage ?? '',
      vet: record.vet ?? '',
      withdrawalUntil: record.withdrawalUntil ?? '',
      cost: record.cost !== undefined ? String(record.cost) : '',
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

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!form.animalId) {
      setError('Choose the animal this health record belongs to.')
      return
    }
    if (!form.date) {
      setError('Choose the date of the health event.')
      return
    }
    if (!form.description.trim()) {
      setError('Add a short description of the event.')
      return
    }
    const cost = form.cost.trim() ? parseFloat(form.cost) : undefined
    if (cost !== undefined && (!Number.isFinite(cost) || cost < 0)) {
      setError('Enter a valid cost, or leave it blank.')
      return
    }

    setSaving(true)
    try {
      const payload = {
        date: form.date,
        animalId: form.animalId,
        type: form.type,
        description: form.description.trim(),
        product: form.product.trim() || undefined,
        dosage: form.dosage.trim() || undefined,
        vet: form.vet.trim() || undefined,
        withdrawalUntil: form.withdrawalUntil || undefined,
        cost,
        notes: form.notes.trim() || undefined,
      }
      if (editing) {
        await db.health.update(editing.id, payload)
      } else {
        await db.health.add({ id: newId(), createdAt: new Date().toISOString(), ...payload })
      }
      closeForm()
    } finally {
      setSaving(false)
    }
  }

  const exportRecords = () => {
    downloadCSV(
      `herdbook-health-${stamp()}.csv`,
      filtered.map((record) => {
        const animal = animalById.get(record.animalId)
        return {
          Date: record.date,
          Tag: animal?.tag ?? '',
          Name: animal?.name ?? '',
          Type: record.type,
          Description: record.description,
          Product: record.product ?? '',
          Dosage: record.dosage ?? '',
          Vet: record.vet ?? '',
          'Withdrawal until': record.withdrawalUntil ?? '',
          Cost: record.cost ?? '',
          Notes: record.notes ?? '',
        }
      }),
    )
  }

  const typeLabel = (value: string) =>
    HEALTH_TYPES.find((item) => item.value === value)?.label ?? value

  return (
    <div className="page">
      <PageHeader
        title="Health & treatments"
        subtitle="Vaccinations, illness, treatments and withdrawals"
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={exportRecords}>
              <Download size={16} /> Export CSV
            </button>
            <button type="button" className="btn btn-primary" onClick={openNew}>
              <Plus size={16} /> Log health
            </button>
          </>
        }
      />

      <div className="stat-grid stat-grid-small">
        <div className="mini-card">
          <span className="mini-label">Records</span>
          <strong>{filtered.length}</strong>
          <span className="mini-sub">In selected range</span>
        </div>
        <div className="mini-card">
          <span className="mini-label">Treatments</span>
          <strong>{treatments}</strong>
          <span className="mini-sub">Treatment events</span>
        </div>
        <div className="mini-card">
          <span className="mini-label">Active withdrawals</span>
          <strong>{activeWithdrawals}</strong>
          <span className="mini-sub">Milk cannot be sold</span>
        </div>
        <div className="mini-card">
          <span className="mini-label">Health cost</span>
          <strong>{fmtMoney(totalCost, settings.currency)}</strong>
          <span className="mini-sub">Recorded costs</span>
        </div>
      </div>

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
          <span>Type</span>
          <select className="input" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
            <option value="all">All types</option>
            {HEALTH_TYPES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="check-field">
          <input
            type="checkbox"
            checked={onlyWithdrawals}
            onChange={(event) => setOnlyWithdrawals(event.target.checked)}
          />
          Active withdrawal only
        </label>
        <span className="toolbar-count">{filtered.length} records</span>
      </div>

      <section className="card">
        <div className="card-head">
          <div>
            <h2>Health records</h2>
            <p>
              {filtered.length === 0
                ? 'Nothing recorded for these filters'
                : `Showing ${Math.min(filtered.length, 300)} of ${filtered.length}`}
            </p>
          </div>
        </div>
        {filtered.length === 0 ? (
          <EmptyState
            icon={HeartPulse}
            title="No health records found"
            description="Change the filters or log a new health event."
            action={
              <button className="btn btn-primary" onClick={openNew}>
                <Plus size={16} /> Log health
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
                  <th>Type</th>
                  <th>Description</th>
                  <th>Product / dosage</th>
                  <th>Withdrawal</th>
                  <th className="num">Cost</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 300).map((record) => {
                  const withdrawalActive =
                    record.withdrawalUntil && record.withdrawalUntil >= today
                  return (
                    <tr key={record.id}>
                      <td>{formatDate(record.date)}</td>
                      <td>
                        <AnimalLabel animal={animalById.get(record.animalId)} />
                      </td>
                      <td>
                        <Badge tone={typeTone(record.type)}>{typeLabel(record.type)}</Badge>
                      </td>
                      <td>
                        <div>{record.description}</div>
                        {record.vet && <div className="sub-text">Vet: {record.vet}</div>}
                      </td>
                      <td className="muted">
                        {[record.product, record.dosage].filter(Boolean).join(' · ') || '—'}
                      </td>
                      <td>
                        {record.withdrawalUntil ? (
                          <Badge tone={withdrawalActive ? 'amber' : 'gray'}>
                            {formatDate(record.withdrawalUntil)}
                          </Badge>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="num">
                        {record.cost !== undefined ? fmtMoney(record.cost, settings.currency) : '—'}
                      </td>
                      <td className="row-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label="Edit health record"
                          onClick={() => openEdit(record)}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          aria-label="Delete health record"
                          onClick={async () => {
                            if (!window.confirm('Delete this health record?')) return
                            await db.health.delete(record.id)
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        open={formOpen}
        title={editing ? 'Edit health record' : 'Log health event'}
        subtitle="Vaccinations, treatments, illness and checkups."
        onClose={closeForm}
        size="lg"
      >
        <form className="form" onSubmit={submit}>
          <div className="form-body">
            {error && <div className="form-error">{error}</div>}
            <div className="form-grid">
              <Field label="Date" htmlFor="health-date" required>
                <input
                  id="health-date"
                  type="date"
                  className="input"
                  value={form.date}
                  onChange={(event) => setForm({ ...form, date: event.target.value })}
                />
              </Field>
              <Field label="Animal" htmlFor="health-animal" required>
                <AnimalSelect
                  id="health-animal"
                  animals={animals}
                  value={form.animalId}
                  onChange={(value) => setForm({ ...form, animalId: value })}
                />
              </Field>
              <Field label="Event type" htmlFor="health-type" required>
                <select
                  id="health-type"
                  className="input"
                  value={form.type}
                  onChange={(event) => setForm({ ...form, type: event.target.value as HealthType })}
                >
                  {HEALTH_TYPES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Cost" htmlFor="health-cost">
                <input
                  id="health-cost"
                  type="number"
                  className="input"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  value={form.cost}
                  onChange={(event) => setForm({ ...form, cost: event.target.value })}
                  placeholder={`Optional · ${settings.currency}`}
                />
              </Field>
              <Field label="Description" htmlFor="health-description" required className="span-2">
                <input
                  id="health-description"
                  className="input"
                  value={form.description}
                  onChange={(event) => setForm({ ...form, description: event.target.value })}
                  placeholder="e.g. Mastitis in left rear quarter"
                />
              </Field>
              <Field label="Product" htmlFor="health-product">
                <input
                  id="health-product"
                  className="input"
                  value={form.product}
                  onChange={(event) => setForm({ ...form, product: event.target.value })}
                  placeholder="e.g. Antibiotic name"
                />
              </Field>
              <Field label="Dosage" htmlFor="health-dosage">
                <input
                  id="health-dosage"
                  className="input"
                  value={form.dosage}
                  onChange={(event) => setForm({ ...form, dosage: event.target.value })}
                  placeholder="e.g. 10 ml for 3 days"
                />
              </Field>
              <Field label="Vet" htmlFor="health-vet">
                <input
                  id="health-vet"
                  className="input"
                  value={form.vet}
                  onChange={(event) => setForm({ ...form, vet: event.target.value })}
                  placeholder="Veterinarian name"
                />
              </Field>
              <Field
                label="Milk withdrawal until"
                htmlFor="health-withdrawal"
                hint="Leave blank if there is no withdrawal period."
              >
                <input
                  id="health-withdrawal"
                  type="date"
                  className="input"
                  value={form.withdrawalUntil}
                  onChange={(event) => setForm({ ...form, withdrawalUntil: event.target.value })}
                />
              </Field>
              <Field label="Notes" htmlFor="health-notes" className="span-2">
                <textarea
                  id="health-notes"
                  className="input"
                  rows={3}
                  value={form.notes}
                  onChange={(event) => setForm({ ...form, notes: event.target.value })}
                  placeholder="Optional follow-up notes…"
                />
              </Field>
            </div>
          </div>
          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={closeForm}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Add record'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
