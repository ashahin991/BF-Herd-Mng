import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Download, Milk, Pencil, Plus, Trash2 } from 'lucide-react'
import { db, newId } from '../db/db'
import type { Animal, MilkRecord, MilkSession } from '../types'
import { MILK_SESSIONS } from '../constants'
import { addDays, formatDate, formatDateShort, todayISO } from '../utils/date'
import { fmtLiters, fmtNumber } from '../utils/format'
import { downloadCSV, stamp } from '../utils/backup'
import { useSettings } from '../settings'
import PageHeader from '../components/PageHeader'
import EmptyState from '../components/EmptyState'
import AnimalSelect from '../components/AnimalSelect'
import AnimalLabel from '../components/AnimalLabel'
import Field from '../components/Field'
import Modal from '../components/Modal'

interface MilkForm {
  date: string
  animalId: string
  session: MilkSession
  liters: string
  notes: string
}

const newForm = (animalId = ''): MilkForm => ({
  date: todayISO(),
  animalId,
  session: 'morning',
  liters: '',
  notes: '',
})

export default function MilkPage() {
  const today = todayISO()
  const { settings } = useSettings()
  const [from, setFrom] = useState(addDays(today, -29))
  const [to, setTo] = useState(today)
  const [animalFilter, setAnimalFilter] = useState('all')
  const [sessionFilter, setSessionFilter] = useState('all')

  const [params, setParams] = useSearchParams()
  const [initialAnimal] = useState(() => params.get('animal') ?? '')
  const [formOpen, setFormOpen] = useState(() => params.get('new') !== null)
  const [editing, setEditing] = useState<MilkRecord | null>(null)
  const [form, setForm] = useState<MilkForm>(newForm(initialAnimal))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (params.toString()) setParams({}, { replace: true })
    // Clear deep-link parameters once, after the form has been initialised.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const animals = useLiveQuery(() => db.animals.toArray(), [], [] as Animal[])
  const records = useLiveQuery(
    () =>
      db.milk
        .where('date')
        .between(from || '0000-01-01', to || '9999-12-31', true, true)
        .toArray(),
    [from, to],
    [] as MilkRecord[],
  )

  const animalById = new Map(animals.map((animal) => [animal.id, animal]))
  const filtered = records
    .filter((record) => {
      if (animalFilter !== 'all' && record.animalId !== animalFilter) return false
      if (sessionFilter !== 'all' && record.session !== sessionFilter) return false
      return true
    })
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date)
      return a.session.localeCompare(b.session)
    })

  const total = filtered.reduce((sum, record) => sum + record.liters, 0)
  const days = new Set(filtered.map((record) => record.date)).size
  const average = days > 0 ? total / days : 0

  const byAnimal = new Map<string, number>()
  for (const record of filtered) {
    byAnimal.set(record.animalId, (byAnimal.get(record.animalId) ?? 0) + record.liters)
  }
  const topCow = Array.from(byAnimal.entries())
    .map(([animalId, liters]) => ({ animal: animalById.get(animalId), liters }))
    .sort((a, b) => b.liters - a.liters)[0]

  const daily = new Map<string, number>()
  for (const record of filtered) {
    daily.set(record.date, (daily.get(record.date) ?? 0) + record.liters)
  }
  const chartData = Array.from(daily.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-60)
    .map(([date, liters]) => ({ date: formatDateShort(date), liters: Math.round(liters * 10) / 10 }))

  const openNew = () => {
    setEditing(null)
    setForm(newForm(initialAnimal))
    setError('')
    setFormOpen(true)
  }

  const openEdit = (record: MilkRecord) => {
    setEditing(record)
    setForm({
      date: record.date,
      animalId: record.animalId,
      session: record.session,
      liters: String(record.liters),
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
    const liters = parseFloat(form.liters)
    if (!form.animalId) {
      setError('Choose the animal that was milked.')
      return
    }
    if (!form.date) {
      setError('Choose the date of the milk record.')
      return
    }
    if (!Number.isFinite(liters) || liters <= 0) {
      setError('Enter a milk quantity greater than zero.')
      return
    }
    setSaving(true)
    try {
      const payload = {
        date: form.date,
        animalId: form.animalId,
        session: form.session,
        liters,
        notes: form.notes.trim() || undefined,
      }
      if (editing) {
        await db.milk.update(editing.id, payload)
      } else {
        await db.milk.add({ id: newId(), createdAt: new Date().toISOString(), ...payload })
      }
      closeForm()
    } finally {
      setSaving(false)
    }
  }

  const exportRecords = () => {
    downloadCSV(
      `herdbook-milk-${stamp()}.csv`,
      filtered.map((record) => {
        const animal = animalById.get(record.animalId)
        return {
          Date: record.date,
          Tag: animal?.tag ?? '',
          Name: animal?.name ?? '',
          Session: record.session,
          Quantity: record.liters,
          Notes: record.notes ?? '',
        }
      }),
    )
  }

  const sessionLabel = (value: string) =>
    MILK_SESSIONS.find((item) => item.value === value)?.label ?? value

  return (
    <div className="page">
      <PageHeader
        title="Milk records"
        subtitle="Morning and evening yield for every cow"
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={exportRecords}>
              <Download size={16} /> Export CSV
            </button>
            <button type="button" className="btn btn-primary" onClick={openNew}>
              <Plus size={16} /> Record milk
            </button>
          </>
        }
      />

      <div className="stat-grid stat-grid-small">
        <div className="mini-card">
          <span className="mini-label">Total milk</span>
          <strong>{fmtLiters(total, settings.milkUnit)}</strong>
          <span className="mini-sub">In selected range</span>
        </div>
        <div className="mini-card">
          <span className="mini-label">Days recorded</span>
          <strong>{days}</strong>
          <span className="mini-sub">{filtered.length} entries</span>
        </div>
        <div className="mini-card">
          <span className="mini-label">Average per day</span>
          <strong>{fmtLiters(average, settings.milkUnit)}</strong>
          <span className="mini-sub">Days with records</span>
        </div>
        <div className="mini-card">
          <span className="mini-label">Top cow</span>
          <strong className="mini-status">{topCow?.animal?.tag ?? '—'}</strong>
          <span className="mini-sub">
            {topCow ? `${topCow.animal?.name ?? 'Unnamed'} · ${fmtLiters(topCow.liters, settings.milkUnit)}` : 'No records'}
          </span>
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
          <span>Session</span>
          <select
            className="input"
            value={sessionFilter}
            onChange={(event) => setSessionFilter(event.target.value)}
          >
            <option value="all">All sessions</option>
            {MILK_SESSIONS.map((option) => (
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
            <h2>Daily production</h2>
            <p>Total milk per day in the selected range</p>
          </div>
        </div>
        <div className="chart-area">
          {chartData.length === 0 ? (
            <EmptyState
              icon={Milk}
              title="No milk records in this range"
              description="Adjust the dates or record a new milk entry."
              action={
                <button className="btn btn-primary" onClick={openNew}>
                  <Plus size={16} /> Record milk
                </button>
              }
            />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 6, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="milkPageFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2a7fb8" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#2a7fb8" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e3e8e1" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#6d7a70' }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#6d7a70' }} tickLine={false} axisLine={false} width={44} />
                <Tooltip
                  formatter={(value) => [`${value} ${settings.milkUnit}`, 'Milk']}
                  contentStyle={{ borderRadius: 10, border: '1px solid #e3e8e1', fontSize: 13 }}
                />
                <Area
                  type="monotone"
                  dataKey="liters"
                  stroke="#2a7fb8"
                  strokeWidth={2.4}
                  fill="url(#milkPageFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <h2>All records</h2>
            <p>
              {filtered.length === 0
                ? 'Nothing recorded for these filters'
                : `Showing ${Math.min(filtered.length, 300)} of ${filtered.length}`}
            </p>
          </div>
        </div>
        {filtered.length === 0 ? (
          <EmptyState
            icon={Milk}
            title="No records found"
            description="Change the filters or add a new milk record."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Animal</th>
                  <th>Session</th>
                  <th className="num">Quantity</th>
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
                    <td>{sessionLabel(record.session)}</td>
                    <td className="num">{fmtNumber(record.liters, 1)}</td>
                    <td className="muted">{record.notes || '—'}</td>
                    <td className="row-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label="Edit milk record"
                        onClick={() => openEdit(record)}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn danger"
                        aria-label="Delete milk record"
                        onClick={async () => {
                          if (!window.confirm('Delete this milk record?')) return
                          await db.milk.delete(record.id)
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
        title={editing ? 'Edit milk record' : 'Record milk'}
        subtitle="Enter the quantity from one milking session."
        onClose={closeForm}
      >
        <form className="form" onSubmit={submit}>
          <div className="form-body">
            {error && <div className="form-error">{error}</div>}
            <div className="form-grid">
              <Field label="Date" htmlFor="milk-date" required>
                <input
                  id="milk-date"
                  type="date"
                  className="input"
                  value={form.date}
                  onChange={(event) => setForm({ ...form, date: event.target.value })}
                />
              </Field>
              <Field label="Animal" htmlFor="milk-animal" required>
                <AnimalSelect
                  id="milk-animal"
                  animals={animals}
                  value={form.animalId}
                  onChange={(value) => setForm({ ...form, animalId: value })}
                />
              </Field>
              <Field label="Session" htmlFor="milk-session" required>
                <select
                  id="milk-session"
                  className="input"
                  value={form.session}
                  onChange={(event) => setForm({ ...form, session: event.target.value as MilkSession })}
                >
                  {MILK_SESSIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={`Quantity (${settings.milkUnit})`} htmlFor="milk-litres" required>
                <input
                  id="milk-litres"
                  type="number"
                  className="input"
                  step="0.1"
                  min="0"
                  inputMode="decimal"
                  value={form.liters}
                  onChange={(event) => setForm({ ...form, liters: event.target.value })}
                  placeholder="e.g. 12.5"
                />
              </Field>
              <Field label="Notes" htmlFor="milk-notes" className="span-2">
                <textarea
                  id="milk-notes"
                  className="input"
                  rows={3}
                  value={form.notes}
                  onChange={(event) => setForm({ ...form, notes: event.target.value })}
                  placeholder="Optional notes, e.g. cow treated, machine issue…"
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
