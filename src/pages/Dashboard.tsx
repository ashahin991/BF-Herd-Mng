import { Link } from 'react-router-dom'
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
import {
  AlertTriangle,
  Baby,
  Beef,
  CalendarDays,
  CheckCircle2,
  HeartPulse,
  Milk,
  Plus,
  Scale,
  TrendingUp,
  Wheat,
} from 'lucide-react'
import { db } from '../db/db'
import { BREEDING_TYPES, HEALTH_TYPES } from '../constants'
import { useSettings } from '../settings'
import type { Animal, BreedingRecord, HealthRecord, MilkRecord, WeightRecord } from '../types'
import { addDays, diffDays, formatDate, formatDateShort, lastNDays, todayISO } from '../utils/date'
import { fmtLiters, fmtMoney, fmtNumber } from '../utils/format'
import { computeReproState, upcomingCalvings } from '../utils/repro'
import PageHeader from '../components/PageHeader'
import StatCard from '../components/StatCard'
import AnimalLabel from '../components/AnimalLabel'
import EmptyState from '../components/EmptyState'

export default function Dashboard() {
  const { settings } = useSettings()
  const today = todayISO()
  const yesterday = addDays(today, -1)

  const animals = useLiveQuery(() => db.animals.toArray(), [], [] as Animal[])
  const milk = useLiveQuery(
    () => db.milk.where('date').aboveOrEqual(addDays(today, -14)).toArray(),
    [today],
    [] as MilkRecord[],
  )
  const withdrawals = useLiveQuery(
    () => db.health.where('withdrawalUntil').aboveOrEqual(today).toArray(),
    [today],
    [] as HealthRecord[],
  )
  const breeding = useLiveQuery(() => db.breeding.toArray(), [], [] as BreedingRecord[])
  const weights = useLiveQuery(
    () => db.weights.orderBy('date').reverse().limit(12).toArray(),
    [],
    [] as WeightRecord[],
  )
  const healthRecent = useLiveQuery(
    () => db.health.orderBy('date').reverse().limit(8).toArray(),
    [],
    [] as HealthRecord[],
  )
  const breedingRecent = useLiveQuery(
    () => db.breeding.orderBy('date').reverse().limit(8).toArray(),
    [],
    [] as BreedingRecord[],
  )
  const monthSpend = useLiveQuery(
    () =>
      db.expenses
        .where('date')
        .aboveOrEqual(`${today.slice(0, 7)}-01`)
        .toArray(),
    [today],
    [],
  )

  const animalById = new Map(animals.map((animal) => [animal.id, animal]))
  const activeAnimals = animals.filter((animal) => animal.status === 'active')
  const cows = activeAnimals.filter((animal) => animal.category === 'cow')
  const heifers = activeAnimals.filter((animal) => animal.category === 'heifer')

  const breedingByAnimal = new Map<string, BreedingRecord[]>()
  for (const record of breeding) {
    const list = breedingByAnimal.get(record.animalId) ?? []
    list.push(record)
    breedingByAnimal.set(record.animalId, list)
  }

  let pregnantCount = 0
  let bredCount = 0
  for (const animal of activeAnimals) {
    if (animal.sex !== 'female') continue
    const state = computeReproState(breedingByAnimal.get(animal.id) ?? [])
    if (state.status === 'pregnant') pregnantCount += 1
    if (state.status === 'bred') bredCount += 1
  }

  const todayMilk = milk
    .filter((record) => record.date === today)
    .reduce((total, record) => total + record.liters, 0)
  const yesterdayMilk = milk
    .filter((record) => record.date === yesterday)
    .reduce((total, record) => total + record.liters, 0)
  const delta = todayMilk - yesterdayMilk

  const milkByDay = new Map<string, number>()
  for (const record of milk) {
    milkByDay.set(record.date, (milkByDay.get(record.date) ?? 0) + record.liters)
  }
  const chartData = lastNDays(14).map((date) => ({
    date: formatDateShort(date),
    liters: Math.round((milkByDay.get(date) ?? 0) * 10) / 10,
  }))
  const sevenDayTotal = lastNDays(7).reduce((total, date) => total + (milkByDay.get(date) ?? 0), 0)
  const sevenDayAverage = sevenDayTotal / 7

  const calvings = upcomingCalvings(animals, breeding, 60)

  const withdrawalMap = new Map<string, HealthRecord>()
  for (const record of withdrawals) {
    if (!record.withdrawalUntil) continue
    const existing = withdrawalMap.get(record.animalId)
    if (!existing || existing.withdrawalUntil! < record.withdrawalUntil) {
      withdrawalMap.set(record.animalId, record)
    }
  }
  const activeWithdrawals = Array.from(withdrawalMap.values()).sort((a, b) =>
    (a.withdrawalUntil ?? '').localeCompare(b.withdrawalUntil ?? ''),
  )

  const feedSpend = monthSpend
    .filter((expense) => expense.category === 'feed')
    .reduce((total, expense) => total + expense.amount, 0)
  const allSpend = monthSpend.reduce((total, expense) => total + expense.amount, 0)

  const healthLabel = (type: HealthRecord['type']) =>
    HEALTH_TYPES.find((item) => item.value === type)?.label ?? type
  const breedingLabel = (type: BreedingRecord['type']) =>
    BREEDING_TYPES.find((item) => item.value === type)?.label ?? type

  interface Activity {
    key: string
    date: string
    title: string
    detail: string
    animalId: string
    to: string
    icon: typeof Milk
  }

  const activities: Activity[] = []
  for (const record of healthRecent) {
    activities.push({
      key: `health-${record.id}`,
      date: record.date,
      title: healthLabel(record.type),
      detail: record.description,
      animalId: record.animalId,
      to: '/health',
      icon: HeartPulse,
    })
  }
  for (const record of breedingRecent) {
    activities.push({
      key: `breeding-${record.id}`,
      date: record.date,
      title: breedingLabel(record.type),
      detail: record.bullOrSemen || record.calfDetails || record.notes || 'Breeding event',
      animalId: record.animalId,
      to: '/breeding',
      icon: Baby,
    })
  }
  for (const record of weights) {
    activities.push({
      key: `weight-${record.id}`,
      date: record.date,
      title: 'Weight recorded',
      detail: `${fmtNumber(record.weightKg)} kg`,
      animalId: record.animalId,
      to: '/weights',
      icon: Scale,
    })
  }
  activities.sort((a, b) => b.date.localeCompare(a.date))
  const recentActivity = activities.slice(0, 7)

  return (
    <div className="page">
      <PageHeader
        title="Dashboard"
        subtitle={`${settings.farmName} · ${formatDate(today)}`}
        actions={
          <Link to="/animals?new=1" className="btn btn-primary">
            <Plus size={16} /> Add animal
          </Link>
        }
      />

      {animals.length === 0 && (
        <div className="welcome card">
          <div>
            <h2>Welcome to HerdBook</h2>
            <p>
              Start by adding your first animal, or load a sample herd to explore every feature.
              Everything is stored on this device and works without internet.
            </p>
          </div>
          <div className="welcome-actions">
            <Link to="/animals?new=1" className="btn btn-primary">
              <Plus size={16} /> Add first animal
            </Link>
            <Link to="/settings" className="btn btn-ghost">
              Load demo data
            </Link>
          </div>
        </div>
      )}

      <div className="stat-grid">
        <Link to="/animals" className="stat-link">
          <StatCard
            icon={Beef}
            label="Active animals"
            value={String(activeAnimals.length)}
            hint={`${cows.length} cows · ${heifers.length} heifers`}
          />
        </Link>
        <Link to="/milk" className="stat-link">
          <StatCard
            icon={Milk}
            label="Milk today"
            value={fmtLiters(todayMilk, settings.milkUnit)}
            hint={
              yesterdayMilk > 0
                ? `${delta >= 0 ? '+' : ''}${fmtNumber(delta, 1)} L vs yesterday`
                : 'No records yesterday'
            }
            tone="blue"
          />
        </Link>
        <Link to="/breeding" className="stat-link">
          <StatCard
            icon={Baby}
            label="Confirmed pregnant"
            value={String(pregnantCount)}
            hint={`${bredCount} awaiting pregnancy check`}
            tone="purple"
          />
        </Link>
        <Link to="/reports" className="stat-link">
          <StatCard
            icon={TrendingUp}
            label="7-day average"
            value={`${fmtNumber(sevenDayAverage, 1)} ${settings.milkUnit}/day`}
            hint="Whole herd, all sessions"
            tone="amber"
          />
        </Link>
      </div>

      <div className="dashboard-grid">
        <div className="stack">
          <section className="card">
            <div className="card-head">
              <div>
                <h2>Milk production</h2>
                <p>Daily total, last 14 days</p>
              </div>
              <Link to="/milk" className="text-link">
                View all
              </Link>
            </div>
            <div className="chart-area">
              {milk.length === 0 ? (
                <EmptyState
                  icon={Milk}
                  title="No milk records yet"
                  description="Record morning and evening milk to see the trend here."
                  action={
                    <Link to="/milk?new=1" className="btn btn-primary">
                      Record milk
                    </Link>
                  }
                />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 6, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="milkFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#1f6f4a" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="#1f6f4a" stopOpacity={0.02} />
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
                      stroke="#1f6f4a"
                      strokeWidth={2.4}
                      fill="url(#milkFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <div>
                <h2>Recent activity</h2>
                <p>Latest health, breeding and weight records</p>
              </div>
            </div>
            {recentActivity.length === 0 ? (
              <EmptyState
                title="Nothing recorded yet"
                description="Records you add will appear here."
              />
            ) : (
              <ul className="activity-list">
                {recentActivity.map((activity) => {
                  const Icon = activity.icon
                  return (
                    <li key={activity.key}>
                      <span className="activity-icon">
                        <Icon size={16} />
                      </span>
                      <div className="activity-main">
                        <div className="activity-title">
                          {activity.title}
                          <span className="dot">·</span>
                          <AnimalLabel animal={animalById.get(activity.animalId)} />
                        </div>
                        <div className="activity-detail">{activity.detail}</div>
                      </div>
                      <div className="activity-side">
                        <span>{formatDate(activity.date)}</span>
                        <Link className="text-link" to={activity.to}>
                          Open
                        </Link>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>

        <div className="stack">
          <section className="card">
            <div className="card-head">
              <div>
                <h2>Attention needed</h2>
                <p>Withdrawals and upcoming calvings</p>
              </div>
            </div>

            {activeWithdrawals.length === 0 && calvings.length === 0 ? (
              <div className="all-clear">
                <CheckCircle2 size={18} />
                <span>All clear — no active withdrawals or imminent calvings.</span>
              </div>
            ) : (
              <div className="alert-list">
                {activeWithdrawals.map((record) => (
                  <div className="alert-item alert-amber" key={`w-${record.id}`}>
                    <AlertTriangle size={16} />
                    <div>
                      <div className="alert-title">
                        <AnimalLabel animal={animalById.get(record.animalId)} />
                      </div>
                      <div className="alert-detail">
                        Milk withdrawal until {formatDate(record.withdrawalUntil)} ·{' '}
                        {diffDays(today, record.withdrawalUntil!)} day
                        {diffDays(today, record.withdrawalUntil!) === 1 ? '' : 's'} left
                      </div>
                    </div>
                  </div>
                ))}
                {calvings.map((calving) => (
                  <div className="alert-item alert-blue" key={`c-${calving.animal.id}`}>
                    <CalendarDays size={16} />
                    <div>
                      <div className="alert-title">
                        <AnimalLabel animal={calving.animal} />
                      </div>
                      <div className="alert-detail">
                        Due {formatDate(calving.dueDate)} · in {calving.days} day
                        {calving.days === 1 ? '' : 's'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <div className="card-head">
              <div>
                <h2>Quick actions</h2>
                <p>Common daily tasks</p>
              </div>
            </div>
            <div className="quick-grid">
              <Link to="/milk?new=1" className="quick-action">
                <Milk size={18} /> Record milk
              </Link>
              <Link to="/health?new=1" className="quick-action">
                <HeartPulse size={18} /> Log health
              </Link>
              <Link to="/breeding?new=1" className="quick-action">
                <Baby size={18} /> Breeding event
              </Link>
              <Link to="/weights?new=1" className="quick-action">
                <Scale size={18} /> Weigh animal
              </Link>
              <Link to="/feed?new=1" className="quick-action">
                <Wheat size={18} /> Record feed
              </Link>
              <Link to="/animals?new=1" className="quick-action">
                <Plus size={18} /> New animal
              </Link>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <div>
                <h2>This month</h2>
                <p>Recorded expenses</p>
              </div>
              <Link to="/feed" className="text-link">
                Details
              </Link>
            </div>
            <div className="mini-stats">
              <div>
                <span>Total spend</span>
                <strong>{fmtMoney(allSpend, settings.currency)}</strong>
              </div>
              <div>
                <span>Feed spend</span>
                <strong>{fmtMoney(feedSpend, settings.currency)}</strong>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
