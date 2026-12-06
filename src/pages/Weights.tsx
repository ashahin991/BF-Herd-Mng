import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Download, Pencil, Plus, Scale, Trash2 } from 'lucide-react'
import { db, newId } from '../db/db'
import type { Animal, WeightRecord } from '../types'
import { addDays, formatDate, formatDateShort, todayISO } from '../utils/date'
import { fmtNumber } from '../utils/format'
import { downloadCSV, stamp } from '../utils/backup'
import PageHeader from '../components/PageHeader'
import EmptyState from '../components/EmptyState'
import AnimalSelect from '../components/AnimalSelect'
import AnimalLabel from '../components/AnimalLabel'
import Field from '../components/Field'
import Modal from '../components/Modal'

interface WeightForm {
  date: string
  animalId: string
  weightKg: string
  bodyCondition: string
  notes: string
}

const newForm = (animalId = ''): WeightForm => ({
  date: todayISO(),
  animalId,
  weightKg: '',
  bodyCondition: '',
  notes: '',
})

export default function WeightsPage() {
  const today = todayISO()
  const [from, setFrom] = useState(addDays(today, -365))
  const [to, setTo] = useState(today)
  const [animalFilter, setAnimalFilter] = useState('all')
  const [chartAnimal, setChartAnimal] = useState('')

  const [params, setParams] = useSearchParams()
  const [initialAnimal] = useState(() => params.get('animal') ?? '')
  const [formOpen, setFormOpen] = useState(() => params.get('new') !== null)
  const [editing, setEditing] = useState<WeightRecord | null>(null)
  const [form, setForm] = useState<WeightForm>(newForm(initialAnimal))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (params.toString()) setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const animals = useLiveQuery(() => db.animals.toArray(), [], [] as Animal[])
  const records = useLiveQuery(
    () =>
      db.weights
        .where('date')
        .between(from || '0000-01-01', to || '9999-12-31', true, true)
        .toArray(),
    [from, to],
    [] as WeightRecord[],
  )
  const allWeights = useLiveQuery(() => db.weights.toArray(), [], [] as WeightRecord[])

  const animalById = new Map(animals.map((animal) => [animal.id, animal]))
  const filtered = records
    .filter((record) => animalFilter === 'all' || record.animalId === animalFilter)
    .sort((a, b) => b.date.localeCompare(a.date))

  const animalsWeighed = new Set(filtered.map((record) => record.animalId)).size
  const average = filtered.length > 0
    ? filtered.reduce((sum, record) => sum + record.weightKg, 0) / filtered.length
    : 0
  const latest = filtered[0]

  const weightAnimals = animals.filter((animal) =>
    allWeights.some((record) => record.animalId === animal.id),
  )
  const chartId = chartAnimal || weightAnimals[0]?.id || ''
  const chartRecords = allWeights
    .filter((record) => record.animalId === chartId)
    .sort((a, b) => a.date.localeCompare(b.date))
  const chartData = chartRecords.map((record) => ({
    date: formatDateShort(record.date),
    kg: record.weightKg,
  }))

  const openNew = () => {
    setEditing(null)
    setForm(newForm(initialAnimal))
    setError('')
    setFormOpen(true)
  }

  const openEdit = (record: WeightRecord) => {
    setEditing(record)
    setForm({
      date: record.date,
      animalId: record.animalId,
      weightKg: String(record.weightKg),
      bodyCondition: record.bodyCondition !== undefined ? String(record.bodyCondition) : '',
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
      setError('Choose the animal that was weighed.')
      return
    }
    if (!form.date) {
      setError('Choose the weighing date.')
      return
    }
    const weightKg = parseFloat(form.weightKg)
    if (!Number.isFinite(weightKg) || weightKg <= 0) {
      setError('Enter a weight greater than zero.')
      return
    }
    const bodyCondition = form.bodyCondition.trim() ? parseFloat(form.bodyCondition) : undefined
    if (bodyCondition !== undefined && (!Number.isFinite(bodyCondition) || bodyCondition < 1 || bodyCondition > 5)) {
      setError('Body condition score should be between 1.0 and 5.0.')
      return
    }

    setSaving(true)
    try {
      const payload = {
        date: form.date,
        animalId: form.animalId,
        weightKg,
        bodyCondition,
        notes: form.notes.trim() || undefined,
      }
      if (editing) {
        await db.weights.update(editing.id, payload)
      } else {
        await db.weights.add({ id: newId(), createdAt: new Date().toISOString(), ...payload })
      }
      closeForm()
    } finally {
      setSaving(false)
    }
  }

  const exportRecords = () => {
    downloadCSV(
      `herdbook-weights-${stamp()}.csv`,
      filtered.map((record) => {
        const animal = animalById.get(record.animalId)
        return {
          Date: record.date,
          Tag: animal?.tag ?? '',
          Name: animal?.name ?? '',
          'Weight (kg)': record.weightKg,
          'Body condition': record.bodyCondition ?? '',
          Notes: record.notes ?? '',
        }
      }),
    )
  }

  return (
    <div className="page">
      <PageHeader
        title="Weights & growth"
        subtitle="Weigh-ins, growth curves and body condition"
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={exportRecords}>
              <Download size={16} /> Export CSV
            </button>
            <button type="button" className="btn btn-primary" onClick={openNew}>
              <Plus size={16} /> Add weight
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
          <span className="mini-label">Animals weighed</span>
          <strong>{animalsWeighed}</strong>
          <span className="mini-sub">Distinct animals</span>
        </div>
        <div className="mini-card">
          <span className="mini-label">Average weight</span>
          <strong>{filtered.length ? `${fmtNumber(average)} kg` : '—'}</strong>
          <span className="mini-sub">All filtered records</span>
        </div>
        <div className="mini-card">
          <span className="mini-label">Latest weigh-in</span>
          <strong className="mini-status">{latest ? `${fmtNumber(latest.weightKg)} kg` : '—'}</strong>
          <span className="mini-sub">
            {latest ? `${animalById.get(latest.animalId)?.tag ?? ''} · ${formatDate(latest.date)}` : 'No records'}
          </span>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <div>
            <h2>Growth curve</h2>
            <p>Weight history for a single animal</p>
          </div>
          <div className="card-head-action">
            <AnimalSelect
              animals={weightAnimals}
              value={chartId}
              onChange={setChartAnimal}
              placeholder="Choose an animal"
            />
          </div>
        </div>
        <div className="chart-area">
          {chartData.length < 2 ? (
            <EmptyState
              icon={Scale}
              title="Not enough weigh-ins"
              description="Choose an animal with at least two weight records to see a growth curve."
            />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e3e8e1" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#6d7a70' }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#6d7a70' }} tickLine={false} axisLine={false} width={44} />
                <Tooltip
                  formatter={(value) => [`${value} kg`, 'Weight']}
                  contentStyle={{ borderRadius: 10, border: '1px solid #e3e8e1', fontSize: 13 }}
                />
                <Line
                  type="monotone"
                  dataKey="kg"
                  stroke="#1f6f4a"
                  strokeWidth={2.4}
                  dot={{ r: 3, fill: '#1f6f4a' }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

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
        <span className="toolbar-count">{filtered.length} records</span>
      </div>

      <section className="card">
        <div className="card-head">
          <div>
            <h2>Weight records</h2>
            <p>
              {filtered.length === 0
                ? 'Nothing recorded for these filters'
                : `Showing ${Math.min(filtered.length, 300)} of ${filtered.length}`}
            </p>
          </div>
        </div>
        {filtered.length === 0 ? (
          <EmptyState
            icon={Scale}
            title="No weight records found"
            description="Change the filters or add a new weigh-in."
            action={
              <button className="btn btn-primary" onClick={openNew}>
                <Plus size={16} /> Add weight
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
                  <th className="num">Weight (kg)</th>
                  <th className="num">Body condition</th>
                  <th>Notes</th>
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
                    <td className="num">{fmtNumber(record.weightKg)}</td>
                    <td className="num">
                      {record.bodyCondition !== undefined ? fmtNumber(record.bodyCondition, 1) : '—'}
                    </td>
                    <td className="muted">{record.notes || '—'}</td>
                    <td className="row-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label="Edit weight record"
                        onClick={() => openEdit(record)}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn danger"
                        aria-label="Delete weight record"
                        onClick={async () => {
                          if (!window.confirm('Delete this weight record?')) return
                          await db.weights.delete(record.id)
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
        title={editing ? 'Edit weight record' : 'Add weight'}
        subtitle="Regular weigh-ins build a reliable growth curve."
        onClose={closeForm}
      >
        <form className="form" onSubmit={submit}>
          <div className="form-body">
            {error && <div className="form-error">{error}</div>}
            <div className="form-grid">
              <Field label="Date" htmlFor="weight-date" required>
                <input
                  id="weight-date"
                  type="date"
                  className="input"
                  value={form.date}
                  onChange={(event) => setForm({ ...form, date: event.target.value })}
                />
              </Field>
              <Field label="Animal" htmlFor="weight-animal" required>
                <AnimalSelect
                  id="weight-animal"
                  animals={animals}
                  value={form.animalId}
                  onChange={(value) => setForm({ ...form, animalId: value })}
                />
              </Field>
              <Field label="Weight (kg)" htmlFor="weight-kg" required>
                <input
                  id="weight-kg"
                  type="number"
                  className="input"
                  step="0.1"
                  min="0"
                  inputMode="decimal"
                  value={form.weightKg}
                  onChange={(event) => setForm({ ...form, weightKg: event.target.value })}
                  placeholder="e.g. 550"
                />
              </Field>
              <Field
                label="Body condition score"
                htmlFor="weight-bcs"
                hint="Optional, 1.0 (thin) to 5.0 (fat)."
              >
                <input
                  id="weight-bcs"
                  type="number"
                  className="input"
                  step="0.25"
                  min="1"
                  max="5"
                  inputMode="decimal"
                  value={form.bodyCondition}
                  onChange={(event) => setForm({ ...form, bodyCondition: event.target.value })}
                  placeholder="e.g. 3.25"
                />
              </Field>
              <Field label="Notes" htmlFor="weight-notes" className="span-2">
                <textarea
                  id="weight-notes"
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
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Add weight'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
