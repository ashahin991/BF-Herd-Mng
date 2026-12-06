import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Baby, Coins, Download, HeartPulse, Milk, Printer, TrendingUp, Wallet } from 'lucide-react'
import { db } from '../db/db'
import type {
  Animal,
  BreedingRecord,
  ExpenseRecord,
  FeedRecord,
  HealthRecord,
  MilkRecord,
  WeightRecord,
} from '../types'
import { ANIMAL_CATEGORIES, BREEDING_TYPES, EXPENSE_CATEGORIES, HEALTH_TYPES } from '../constants'
import { useSettings } from '../settings'
import {
  addDays,
  formatDate,
  formatDateShort,
  todayISO,
} from '../utils/date'
import { fmtLiters, fmtMoney, fmtNumber } from '../utils/format'
import { downloadCSV, stamp } from '../utils/backup'
import { computeReproState } from '../utils/repro'
import PageHeader from '../components/PageHeader'
import StatCard from '../components/StatCard'
import EmptyState from '../components/EmptyState'

export default function Reports() {
  const today = todayISO()
  const { settings } = useSettings()
  const [from, setFrom] = useState(addDays(today, -29))
  const [to, setTo] = useState(today)

  const animals = useLiveQuery(() => db.animals.toArray(), [], [] as Animal[])
  const milk = useLiveQuery(
    () => db.milk.where('date').between(from || '0000-01-01', to || '9999-12-31', true, true).toArray(),
    [from, to],
    [] as MilkRecord[],
  )
  const health = useLiveQuery(
    () => db.health.where('date').between(from || '0000-01-01', to || '9999-12-31', true, true).toArray(),
    [from, to],
    [] as HealthRecord[],
  )
  const breeding = useLiveQuery(
    () => db.breeding.where('date').between(from || '0000-01-01', to || '9999-12-31', true, true).toArray(),
    [from, to],
    [] as BreedingRecord[],
  )
  const weights = useLiveQuery(
    () => db.weights.where('date').between(from || '0000-01-01', to || '9999-12-31', true, true).toArray(),
    [from, to],
    [] as WeightRecord[],
  )
  const feed = useLiveQuery(
    () => db.feed.where('date').between(from || '0000-01-01', to || '9999-12-31', true, true).toArray(),
    [from, to],
    [] as FeedRecord[],
  )
  const expenses = useLiveQuery(
    () => db.expenses.where('date').between(from || '0000-01-01', to || '9999-12-31', true, true).toArray(),
    [from, to],
    [] as ExpenseRecord[],
  )
  const allBreeding = useLiveQuery(() => db.breeding.toArray(), [], [] as BreedingRecord[])
  const activeWithdrawalRecords = useLiveQuery(
    () => db.health.where('withdrawalUntil').aboveOrEqual(today).toArray(),
    [today],
    [] as HealthRecord[],
  )

  const animalById = new Map(animals.map((animal) => [animal.id, animal]))
  const activeAnimals = animals.filter((animal) => animal.status === 'active')

  const milkTotal = milk.reduce((sum, record) => sum + record.liters, 0)
  const milkDays = new Set(milk.map((record) => record.date)).size
  const milkAverage = milkDays > 0 ? milkTotal / milkDays : 0
  const feedCost = feed.reduce((sum, record) => sum + (record.cost ?? 0), 0)
  const expenseTotal = expenses.reduce((sum, record) => sum + record.amount, 0)
  const totalCost = feedCost + expenseTotal
  const costPerLitre = milkTotal > 0 ? totalCost / milkTotal : 0

  const daily = new Map<string, number>()
  for (const record of milk) {
    daily.set(record.date, (daily.get(record.date) ?? 0) + record.liters)
  }
  const milkTrend = Array.from(daily.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-90)
    .map(([date, liters]) => ({ date: formatDateShort(date), liters: Math.round(liters * 10) / 10 }))

  const byCow = new Map<string, number>()
  for (const record of milk) {
    byCow.set(record.animalId, (byCow.get(record.animalId) ?? 0) + record.liters)
  }
  const topCows = Array.from(byCow.entries())
    .map(([animalId, liters]) => {
      const animal = animalById.get(animalId)
      return {
        label: animal ? `${animal.tag}${animal.name ? ` ${animal.name}` : ''}` : 'Unknown',
        liters: Math.round(liters * 10) / 10,
      }
    })
    .sort((a, b) => b.liters - a.liters)
    .slice(0, 8)

  const breedingByAnimal = new Map<string, BreedingRecord[]>()
  for (const record of allBreeding) {
    const list = breedingByAnimal.get(record.animalId) ?? []
    list.push(record)
    breedingByAnimal.set(record.animalId, list)
  }
  let pregnant = 0
  let awaitingCheck = 0
  let open = 0
  for (const animal of activeAnimals) {
    if (animal.sex !== 'female') continue
    const state = computeReproState(breedingByAnimal.get(animal.id) ?? [])
    if (state.status === 'pregnant') pregnant += 1
    if (state.status === 'bred') awaitingCheck += 1
    if (state.status === 'open') open += 1
  }
  const calvingsInRange = breeding.filter((record) => record.type === 'calving').length
  const servicesInRange = breeding.filter(
    (record) => record.type === 'service' || record.type === 'insemination',
  ).length
  const checksInRange = breeding.filter((record) => record.type === 'pregnancy_check').length

  const vaccinations = health.filter((record) => record.type === 'vaccination').length
  const treatments = health.filter((record) => record.type === 'treatment').length
  const illnesses = health.filter((record) => record.type === 'illness').length
  const healthCost = health.reduce((sum, record) => sum + (record.cost ?? 0), 0)
  const withdrawalAnimals = new Set(activeWithdrawalRecords.map((record) => record.animalId)).size

  const composition = ANIMAL_CATEGORIES.map((category) => ({
    label: category.label,
    count: activeAnimals.filter((animal) => animal.category === category.value).length,
  })).filter((item) => item.count > 0)
  const maxComposition = Math.max(1, ...composition.map((item) => item.count))

  const expenseByCategory = new Map<string, number>()
  for (const expense of expenses) {
    expenseByCategory.set(expense.category, (expenseByCategory.get(expense.category) ?? 0) + expense.amount)
  }
  const costItems = [
    { label: 'Feed records', amount: feedCost },
    ...Array.from(expenseByCategory.entries()).map(([category, amount]) => ({
      label: EXPENSE_CATEGORIES.find((item) => item.value === category)?.label ?? category,
      amount,
    })),
  ].filter((item) => item.amount > 0)
  const maxCost = Math.max(1, ...costItems.map((item) => item.amount))

  const setPreset = (days: number) => {
    setTo(today)
    setFrom(addDays(today, -(days - 1)))
  }

  const exportMilk = () => {
    downloadCSV(
      `herdbook-milk-${from}_${to}.csv`,
      milk.map((record) => ({
        Date: record.date,
        Tag: animalById.get(record.animalId)?.tag ?? '',
        Name: animalById.get(record.animalId)?.name ?? '',
        Session: record.session,
        Quantity: record.liters,
      })),
    )
  }
  const exportHealth = () => {
    downloadCSV(
      `herdbook-health-${from}_${to}.csv`,
      health.map((record) => ({
        Date: record.date,
        Tag: animalById.get(record.animalId)?.tag ?? '',
        Type: HEALTH_TYPES.find((item) => item.value === record.type)?.label ?? record.type,
        Description: record.description,
        Product: record.product ?? '',
        Cost: record.cost ?? '',
      })),
    )
  }
  const exportBreeding = () => {
    downloadCSV(
      `herdbook-breeding-${from}_${to}.csv`,
      breeding.map((record) => ({
        Date: record.date,
        Tag: animalById.get(record.animalId)?.tag ?? '',
        Event: BREEDING_TYPES.find((item) => item.value === record.type)?.label ?? record.type,
        Result: record.result ?? '',
        'Expected calving': record.expectedCalving ?? '',
      })),
    )
  }
  const exportWeights = () => {
    downloadCSV(
      `herdbook-weights-${from}_${to}.csv`,
      weights.map((record) => ({
        Date: record.date,
        Tag: animalById.get(record.animalId)?.tag ?? '',
        'Weight (kg)': record.weightKg,
        'Body condition': record.bodyCondition ?? '',
      })),
    )
  }
  const exportFeed = () => {
    downloadCSV(
      `herdbook-feed-${from}_${to}.csv`,
      feed.map((record) => ({
        Date: record.date,
        'Feed type': record.feedType,
        Quantity: record.quantity,
        Unit: record.unit,
        Cost: record.cost ?? '',
      })),
    )
  }
  const exportExpenses = () => {
    downloadCSV(
      `herdbook-expenses-${from}_${to}.csv`,
      expenses.map((record) => ({
        Date: record.date,
        Category: record.category,
        Description: record.description,
        Amount: record.amount,
      })),
    )
  }
  const exportAnimals = () => {
    downloadCSV(
      `herdbook-animals-${stamp()}.csv`,
      animals.map((animal) => ({
        Tag: animal.tag,
        Name: animal.name ?? '',
        Sex: animal.sex,
        Category: animal.category,
        Breed: animal.breed,
        'Birth date': animal.birthDate ?? '',
        Status: animal.status,
      })),
    )
  }

  return (
    <div className="page">
      <PageHeader
        title="Reports"
        subtitle={`${formatDate(from)} – ${formatDate(to)}`}
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => window.print()}>
              <Printer size={16} /> Print
            </button>
          </>
        }
      />

      <div className="toolbar card">
        <div className="preset-group">
          <button type="button" className="chip" onClick={() => setPreset(7)}>
            Last 7 days
          </button>
          <button type="button" className="chip" onClick={() => setPreset(30)}>
            Last 30 days
          </button>
          <button type="button" className="chip" onClick={() => setPreset(90)}>
            Last 90 days
          </button>
          <button
            type="button"
            className="chip"
            onClick={() => {
              setFrom(`${today.slice(0, 7)}-01`)
              setTo(today)
            }}
          >
            This month
          </button>
          <button
            type="button"
            className="chip"
            onClick={() => {
              setFrom(`${today.slice(0, 4)}-01-01`)
              setTo(today)
            }}
          >
            This year
          </button>
        </div>
        <label className="compact-field">
          <span>From</span>
          <input type="date" className="input" value={from} onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label className="compact-field">
          <span>To</span>
          <input type="date" className="input" value={to} onChange={(event) => setTo(event.target.value)} />
        </label>
      </div>

      <div className="stat-grid">
        <StatCard
          icon={Milk}
          label="Milk produced"
          value={fmtLiters(milkTotal, settings.milkUnit)}
          hint={`${fmtLiters(milkAverage, settings.milkUnit)} per recorded day`}
          tone="blue"
        />
        <StatCard
          icon={Wallet}
          label="Total costs"
          value={fmtMoney(totalCost, settings.currency)}
          hint={`Feed ${fmtMoney(feedCost, settings.currency)} · other ${fmtMoney(expenseTotal, settings.currency)}`}
          tone="amber"
        />
        <StatCard
          icon={Coins}
          label="Cost per litre"
          value={milkTotal > 0 ? fmtMoney(costPerLitre, settings.currency) : '—'}
          hint={`${milk.length} milk entries`}
          tone="purple"
        />
        <StatCard
          icon={Baby}
          label="Confirmed pregnant"
          value={String(pregnant)}
          hint={`${awaitingCheck} awaiting check · ${open} open`}
        />
      </div>

      <div className="two-col">
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Milk production</h2>
              <p>Daily total in the selected range</p>
            </div>
          </div>
          <div className="chart-area">
            {milkTrend.length === 0 ? (
              <EmptyState icon={Milk} title="No milk records in this range" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={milkTrend} margin={{ top: 10, right: 6, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="reportMilkFill" x1="0" y1="0" x2="0" y2="1">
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
                    fill="url(#reportMilkFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <div>
              <h2>Top cows</h2>
              <p>Milk yield in the selected range</p>
            </div>
          </div>
          <div className="chart-area">
            {topCows.length === 0 ? (
              <EmptyState icon={TrendingUp} title="No milk records" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topCows} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 4 }}>
                  <XAxis type="number" hide />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={92}
                    tick={{ fontSize: 11, fill: '#42514a' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    formatter={(value) => [`${value} ${settings.milkUnit}`, 'Milk']}
                    contentStyle={{ borderRadius: 10, border: '1px solid #e3e8e1', fontSize: 13 }}
                  />
                  <Bar dataKey="liters" fill="#1f6f4a" radius={[0, 6, 6, 0]} barSize={14} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>

      <div className="two-col">
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Cost breakdown</h2>
              <p>Feed and expenses in the selected range</p>
            </div>
          </div>
          {costItems.length === 0 ? (
            <EmptyState icon={Wallet} title="No costs recorded" />
          ) : (
            <div className="category-bars">
              {costItems.map((item) => (
                <div className="bar-row" key={item.label}>
                  <span className="bar-label">{item.label}</span>
                  <div className="bar-track">
                    <div
                      className="bar-fill amber"
                      style={{ width: `${(item.amount / maxCost) * 100}%` }}
                    />
                  </div>
                  <strong>{fmtMoney(item.amount, settings.currency)}</strong>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <div>
              <h2>Herd composition</h2>
              <p>Active animals by category</p>
            </div>
          </div>
          {composition.length === 0 ? (
            <EmptyState icon={TrendingUp} title="No active animals" />
          ) : (
            <div className="category-bars">
              {composition.map((item) => (
                <div className="bar-row" key={item.label}>
                  <span className="bar-label">{item.label}</span>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${(item.count / maxComposition) * 100}%` }} />
                  </div>
                  <strong>{item.count}</strong>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="two-col">
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Reproduction</h2>
              <p>Current status and activity in range</p>
            </div>
          </div>
          <dl className="detail-list">
            <div>
              <dt>Confirmed pregnant</dt>
              <dd>{pregnant}</dd>
            </div>
            <div>
              <dt>Awaiting pregnancy check</dt>
              <dd>{awaitingCheck}</dd>
            </div>
            <div>
              <dt>Open</dt>
              <dd>{open}</dd>
            </div>
            <div>
              <dt>Services / AI in range</dt>
              <dd>{servicesInRange}</dd>
            </div>
            <div>
              <dt>Pregnancy checks in range</dt>
              <dd>{checksInRange}</dd>
            </div>
            <div>
              <dt>Calvings in range</dt>
              <dd>{calvingsInRange}</dd>
            </div>
          </dl>
        </section>

        <section className="card">
          <div className="card-head">
            <div>
              <h2>Health</h2>
              <p>Events and costs in range</p>
            </div>
          </div>
          <dl className="detail-list">
            <div>
              <dt>Vaccinations</dt>
              <dd>{vaccinations}</dd>
            </div>
            <div>
              <dt>Treatments</dt>
              <dd>{treatments}</dd>
            </div>
            <div>
              <dt>Illness events</dt>
              <dd>{illnesses}</dd>
            </div>
            <div>
              <dt>Health cost</dt>
              <dd>{fmtMoney(healthCost, settings.currency)}</dd>
            </div>
            <div>
              <dt>Animals in withdrawal</dt>
              <dd>{withdrawalAnimals}</dd>
            </div>
            <div>
              <dt>Weigh-ins in range</dt>
              <dd>{weights.length}</dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="card">
        <div className="card-head">
          <div>
            <h2>Export data</h2>
            <p>CSV files for the selected date range</p>
          </div>
        </div>
        <div className="export-grid">
          <button type="button" className="btn btn-ghost" onClick={exportMilk}>
            <Download size={16} /> Milk ({milk.length})
          </button>
          <button type="button" className="btn btn-ghost" onClick={exportHealth}>
            <Download size={16} /> Health ({health.length})
          </button>
          <button type="button" className="btn btn-ghost" onClick={exportBreeding}>
            <Download size={16} /> Breeding ({breeding.length})
          </button>
          <button type="button" className="btn btn-ghost" onClick={exportWeights}>
            <Download size={16} /> Weights ({weights.length})
          </button>
          <button type="button" className="btn btn-ghost" onClick={exportFeed}>
            <Download size={16} /> Feed ({feed.length})
          </button>
          <button type="button" className="btn btn-ghost" onClick={exportExpenses}>
            <Download size={16} /> Expenses ({expenses.length})
          </button>
          <button type="button" className="btn btn-ghost" onClick={exportAnimals}>
            <Download size={16} /> Animals ({animals.length})
          </button>
        </div>
      </section>
    </div>
  )
}
