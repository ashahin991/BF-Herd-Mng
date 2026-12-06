import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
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
import {
  AlertTriangle,
  ArrowLeft,
  Baby,
  HeartPulse,
  Milk,
  Pencil,
  Plus,
  Scale,
  Trash2,
} from 'lucide-react'
import { db, deleteAnimalCascade } from '../db/db'
import type { Animal, BreedingRecord, HealthRecord, MilkRecord, WeightRecord } from '../types'
import {
  ANIMAL_CATEGORIES,
  ANIMAL_STATUSES,
  BREEDING_METHODS,
  BREEDING_TYPES,
  HEALTH_TYPES,
  MILK_SESSIONS,
  PREGNANCY_RESULTS,
} from '../constants'
import { useSettings } from '../settings'
import { addDays, ageString, formatDate, formatDateShort, todayISO } from '../utils/date'
import { fmtLiters, fmtMoney, fmtNumber, initials } from '../utils/format'
import { computeReproState } from '../utils/repro'
import Badge, { statusTone } from '../components/Badge'
import EmptyState from '../components/EmptyState'
import AnimalFormModal from '../components/AnimalFormModal'

type Tab = 'overview' | 'milk' | 'health' | 'breeding' | 'weights'

export default function AnimalDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { settings } = useSettings()
  const [tab, setTab] = useState<Tab>('overview')
  const [editOpen, setEditOpen] = useState(false)

  const animals = useLiveQuery(() => db.animals.toArray())
  const milk = useLiveQuery(
    () => db.milk.where('animalId').equals(id ?? '').toArray(),
    [id],
    [] as MilkRecord[],
  )
  const health = useLiveQuery(
    () => db.health.where('animalId').equals(id ?? '').toArray(),
    [id],
    [] as HealthRecord[],
  )
  const breeding = useLiveQuery(
    () => db.breeding.where('animalId').equals(id ?? '').toArray(),
    [id],
    [] as BreedingRecord[],
  )
  const weights = useLiveQuery(
    () => db.weights.where('animalId').equals(id ?? '').toArray(),
    [id],
    [] as WeightRecord[],
  )

  if (!animals) {
    return (
      <div className="page">
        <p className="muted">Loading animal…</p>
      </div>
    )
  }

  const animal: Animal | undefined = animals.find((item) => item.id === id)

  if (!animal) {
    return (
      <div className="page">
        <div className="card">
          <EmptyState
            title="Animal not found"
            description="It may have been deleted from the registry."
            action={
              <Link to="/animals" className="btn btn-primary">
                Back to animals
              </Link>
            }
          />
        </div>
      </div>
    )
  }

  const today = todayISO()
  const animalById = new Map(animals.map((item) => [item.id, item]))
  const dam = animal.damId ? animalById.get(animal.damId) : undefined
  const sire = animal.sireId ? animalById.get(animal.sireId) : undefined

  const milkSorted = milk.slice().sort((a, b) => b.date.localeCompare(a.date))
  const healthSorted = health.slice().sort((a, b) => b.date.localeCompare(a.date))
  const breedingSorted = breeding.slice().sort((a, b) => b.date.localeCompare(a.date))
  const weightsSorted = weights.slice().sort((a, b) => b.date.localeCompare(a.date))

  const cutoff = addDays(today, -30)
  const milk30 = milk.filter((record) => record.date >= cutoff).reduce((sum, record) => sum + record.liters, 0)
  const milkToday = milk.filter((record) => record.date === today).reduce((sum, record) => sum + record.liters, 0)
  const latestWeight = weightsSorted[0]
  const repro = computeReproState(breeding)
  const activeWithdrawal = healthSorted.find(
    (record) => record.withdrawalUntil && record.withdrawalUntil >= today,
  )

  const categoryLabel = (value: string) =>
    ANIMAL_CATEGORIES.find((item) => item.value === value)?.label ?? value
  const statusLabel = (value: string) =>
    ANIMAL_STATUSES.find((item) => item.value === value)?.label ?? value
  const healthLabel = (value: string) =>
    HEALTH_TYPES.find((item) => item.value === value)?.label ?? value
  const breedingLabel = (value: string) =>
    BREEDING_TYPES.find((item) => item.value === value)?.label ?? value
  const methodLabel = (value?: string) =>
    BREEDING_METHODS.find((item) => item.value === value)?.label ?? '—'
  const resultLabel = (value?: string) =>
    PREGNANCY_RESULTS.find((item) => item.value === value)?.label ?? '—'
  const sessionLabel = (value: string) =>
    MILK_SESSIONS.find((item) => item.value === value)?.label ?? value

  const weightChart = weights
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((record) => ({
      date: formatDateShort(record.date),
      kg: record.weightKg,
    }))

  const timeline = [
    ...healthSorted.map((record) => ({
      key: `h-${record.id}`,
      date: record.date,
      icon: HeartPulse,
      title: healthLabel(record.type),
      detail: record.description,
    })),
    ...breedingSorted.map((record) => ({
      key: `b-${record.id}`,
      date: record.date,
      icon: Baby,
      title: breedingLabel(record.type),
      detail: record.bullOrSemen || record.calfDetails || record.notes || 'Breeding event',
    })),
    ...weightsSorted.map((record) => ({
      key: `w-${record.id}`,
      date: record.date,
      icon: Scale,
      title: 'Weight recorded',
      detail: `${fmtNumber(record.weightKg)} kg`,
    })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 8)

  const deleteAnimal = async () => {
    const name = animal.name ? ` (${animal.name})` : ''
    const confirmed = window.confirm(
      `Delete ${animal.tag}${name} and ALL of its records? This cannot be undone.`,
    )
    if (!confirmed) return
    await deleteAnimalCascade(animal.id)
    navigate('/animals')
  }

  const tabs: Array<{ id: Tab; label: string; count?: number }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'milk', label: 'Milk', count: milk.length },
    { id: 'health', label: 'Health', count: health.length },
    { id: 'breeding', label: 'Breeding', count: breeding.length },
    { id: 'weights', label: 'Weights', count: weights.length },
  ]

  return (
    <div className="page">
      <Link to="/animals" className="back-link">
        <ArrowLeft size={16} /> All animals
      </Link>

      <section className="card detail-head">
        <div className="detail-photo">
          {animal.photo ? (
            <img src={animal.photo} alt={animal.name || animal.tag} />
          ) : (
            <span>{initials(animal.name || animal.tag)}</span>
          )}
        </div>
        <div className="detail-info">
          <div className="detail-tags">
            <span className="tag-chip big">{animal.tag}</span>
            <Badge tone={statusTone(animal.status)}>{statusLabel(animal.status)}</Badge>
          </div>
          <h1>{animal.name || 'Unnamed'}</h1>
          <p className="detail-meta">
            {animal.subCategory ? `${animal.subCategory} · ` : ''}
            {animal.breed || 'Breed not set'} · {categoryLabel(animal.category)} ·{' '}
            {animal.sex === 'female' ? 'Female' : 'Male'} · {ageString(animal.birthDate)}
            {animal.penNumber ? ` · Pen ${animal.penNumber}` : ''}
          </p>
          <div className="detail-parents">
            {dam ? (
              <Link to={`/animals/${dam.id}`}>
                Dam: {dam.tag} {dam.name ? `· ${dam.name}` : ''}
              </Link>
            ) : (
              <span className="muted">Dam not recorded</span>
            )}
            {sire ? (
              <Link to={`/animals/${sire.id}`}>
                Sire: {sire.tag} {sire.name ? `· ${sire.name}` : ''}
              </Link>
            ) : (
              <span className="muted">Sire not recorded</span>
            )}
          </div>
        </div>
        <div className="detail-actions">
          <button type="button" className="btn btn-ghost" onClick={() => setEditOpen(true)}>
            <Pencil size={16} /> Edit
          </button>
          <button type="button" className="btn btn-danger-ghost" onClick={deleteAnimal}>
            <Trash2 size={16} /> Delete
          </button>
        </div>
      </section>

      {activeWithdrawal && (
        <div className="inline-alert">
          <AlertTriangle size={17} />
          <span>
            Milk withdrawal active until {formatDate(activeWithdrawal.withdrawalUntil)} —{' '}
            {activeWithdrawal.description}
          </span>
        </div>
      )}

      <div className="tabs">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`tab ${tab === item.id ? 'active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
            {item.count !== undefined && <span className="tab-count">{item.count}</span>}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="stack">
          <div className="stat-grid stat-grid-small">
            <div className="mini-card">
              <span className="mini-label">Milk last 30 days</span>
              <strong>{fmtLiters(milk30, settings.milkUnit)}</strong>
            </div>
            <div className="mini-card">
              <span className="mini-label">Milk today</span>
              <strong>{fmtLiters(milkToday, settings.milkUnit)}</strong>
            </div>
            <div className="mini-card">
              <span className="mini-label">Latest weight</span>
              <strong>{latestWeight ? `${fmtNumber(latestWeight.weightKg)} kg` : '—'}</strong>
            </div>
            <div className="mini-card">
              <span className="mini-label">Reproduction</span>
              <strong className="mini-status">{repro.label}</strong>
              {repro.dueDate && (
                <span className="mini-sub">Due {formatDate(repro.dueDate)}</span>
              )}
            </div>
          </div>

          <div className="two-col">
            <section className="card">
              <div className="card-head">
                <div>
                  <h2>Profile</h2>
                  <p>Registration details</p>
                </div>
              </div>
              <dl className="detail-list">
                <div>
                  <dt>Tag / ID</dt>
                  <dd>{animal.tag}</dd>
                </div>
                <div>
                  <dt>Name</dt>
                  <dd>{animal.name || '—'}</dd>
                </div>
                <div>
                  <dt>Breed</dt>
                  <dd>{animal.breed || '—'}</dd>
                </div>
                <div>
                  <dt>Category</dt>
                  <dd>{categoryLabel(animal.category)}</dd>
                </div>
                <div>
                  <dt>Sub-category</dt>
                  <dd>{animal.subCategory || '—'}</dd>
                </div>
                <div>
                  <dt>Pen number</dt>
                  <dd>{animal.penNumber || '—'}</dd>
                </div>
                <div>
                  <dt>Sex</dt>
                  <dd>{animal.sex === 'female' ? 'Female' : 'Male'}</dd>
                </div>
                <div>
                  <dt>Birth date</dt>
                  <dd>{animal.birthDate ? `${formatDate(animal.birthDate)} (${ageString(animal.birthDate)})` : '—'}</dd>
                </div>
                <div>
                  <dt>Registered</dt>
                  <dd>{formatDate(animal.createdAt.slice(0, 10))}</dd>
                </div>
              </dl>
              {animal.notes && <p className="detail-notes">{animal.notes}</p>}
            </section>

            <section className="card">
              <div className="card-head">
                <div>
                  <h2>History</h2>
                  <p>Most recent records</p>
                </div>
              </div>
              {timeline.length === 0 ? (
                <EmptyState
                  title="No history yet"
                  description="Use the tabs above to add milk, health, breeding or weight records."
                />
              ) : (
                <ul className="timeline">
                  {timeline.map((event) => {
                    const Icon = event.icon
                    return (
                      <li key={event.key}>
                        <span className="timeline-icon">
                          <Icon size={15} />
                        </span>
                        <div>
                          <div className="timeline-title">{event.title}</div>
                          <div className="timeline-detail">{event.detail}</div>
                        </div>
                        <span className="timeline-date">{formatDate(event.date)}</span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {tab === 'milk' && (
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Milk records</h2>
              <p>
                {fmtLiters(milk.reduce((sum, record) => sum + record.liters, 0), settings.milkUnit)} recorded across{' '}
                {milk.length} entries
              </p>
            </div>
            <Link to={`/milk?new=1&animal=${animal.id}`} className="btn btn-primary btn-sm">
              <Plus size={16} /> Record milk
            </Link>
          </div>
          {milkSorted.length === 0 ? (
            <EmptyState
              icon={Milk}
              title="No milk records"
              description="Record morning and evening milk for this animal."
            />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Session</th>
                    <th className="num">Quantity</th>
                    <th>Notes</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {milkSorted.map((record) => (
                    <tr key={record.id}>
                      <td>{formatDate(record.date)}</td>
                      <td>{sessionLabel(record.session)}</td>
                      <td className="num">{fmtNumber(record.liters, 1)}</td>
                      <td className="muted">{record.notes || '—'}</td>
                      <td className="row-actions">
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
      )}

      {tab === 'health' && (
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Health records</h2>
              <p>Vaccinations, treatments and checkups</p>
            </div>
            <Link to={`/health?new=1&animal=${animal.id}`} className="btn btn-primary btn-sm">
              <Plus size={16} /> Log health
            </Link>
          </div>
          {healthSorted.length === 0 ? (
            <EmptyState
              icon={HeartPulse}
              title="No health records"
              description="Log vaccinations, treatments, illnesses and checkups here."
            />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Description</th>
                    <th>Product / dosage</th>
                    <th>Withdrawal</th>
                    <th className="num">Cost</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {healthSorted.map((record) => {
                    const active = record.withdrawalUntil && record.withdrawalUntil >= today
                    return (
                      <tr key={record.id}>
                        <td>{formatDate(record.date)}</td>
                        <td>
                          <Badge tone={record.type === 'illness' ? 'red' : record.type === 'treatment' ? 'amber' : 'blue'}>
                            {healthLabel(record.type)}
                          </Badge>
                        </td>
                        <td>{record.description}</td>
                        <td className="muted">
                          {[record.product, record.dosage].filter(Boolean).join(' · ') || '—'}
                        </td>
                        <td>
                          {record.withdrawalUntil ? (
                            <Badge tone={active ? 'amber' : 'gray'}>
                              {formatDate(record.withdrawalUntil)}
                            </Badge>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="num">
                          {record.cost ? fmtMoney(record.cost, settings.currency) : '—'}
                        </td>
                        <td className="row-actions">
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
      )}

      {tab === 'breeding' && (
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Breeding records</h2>
              <p>{repro.label}{repro.dueDate ? ` · due ${formatDate(repro.dueDate)}` : ''}</p>
            </div>
            <Link to={`/breeding?new=1&animal=${animal.id}`} className="btn btn-primary btn-sm">
              <Plus size={16} /> Add event
            </Link>
          </div>
          {breedingSorted.length === 0 ? (
            <EmptyState
              icon={Baby}
              title="No breeding records"
              description="Record heats, services, pregnancy checks and calvings."
            />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Event</th>
                    <th>Method</th>
                    <th>Bull / semen</th>
                    <th>Result</th>
                    <th>Expected calving</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {breedingSorted.map((record) => (
                    <tr key={record.id}>
                      <td>{formatDate(record.date)}</td>
                      <td>{breedingLabel(record.type)}</td>
                      <td className="muted">{methodLabel(record.method)}</td>
                      <td className="muted">{record.bullOrSemen || record.calfDetails || '—'}</td>
                      <td>{record.result ? resultLabel(record.result) : '—'}</td>
                      <td>{record.expectedCalving ? formatDate(record.expectedCalving) : '—'}</td>
                      <td className="row-actions">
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
      )}

      {tab === 'weights' && (
        <div className="stack">
          <section className="card">
            <div className="card-head">
              <div>
                <h2>Growth</h2>
                <p>Weight history for this animal</p>
              </div>
              <Link to={`/weights?new=1&animal=${animal.id}`} className="btn btn-primary btn-sm">
                <Plus size={16} /> Add weight
              </Link>
            </div>
            <div className="chart-area">
              {weightChart.length < 2 ? (
                <EmptyState
                  icon={Scale}
                  title="Not enough weigh-ins"
                  description="Add at least two weight records to see the growth curve."
                />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={weightChart} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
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

          <section className="card">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th className="num">Weight (kg)</th>
                    <th className="num">Body condition</th>
                    <th>Notes</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {weightsSorted.map((record) => (
                    <tr key={record.id}>
                      <td>{formatDate(record.date)}</td>
                      <td className="num">{fmtNumber(record.weightKg)}</td>
                      <td className="num">
                        {record.bodyCondition ? fmtNumber(record.bodyCondition, 1) : '—'}
                      </td>
                      <td className="muted">{record.notes || '—'}</td>
                      <td className="row-actions">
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
          </section>
        </div>
      )}

      <AnimalFormModal
        open={editOpen}
        animal={animal}
        animals={animals}
        onClose={() => setEditOpen(false)}
      />
    </div>
  )
}
