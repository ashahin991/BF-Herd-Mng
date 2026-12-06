import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Download, Pencil, Plus, Receipt, Trash2, Wheat } from 'lucide-react'
import { db, newId } from '../db/db'
import type {
  Animal,
  ExpenseCategory,
  ExpenseRecord,
  FeedRecord,
  MilkRecord,
} from '../types'
import { EXPENSE_CATEGORIES, FEED_UNITS } from '../constants'
import { useSettings } from '../settings'
import { addDays, formatDate, todayISO } from '../utils/date'
import { fmtMoney, fmtNumber } from '../utils/format'
import { downloadCSV, stamp } from '../utils/backup'
import PageHeader from '../components/PageHeader'
import EmptyState from '../components/EmptyState'
import AnimalSelect from '../components/AnimalSelect'
import AnimalLabel from '../components/AnimalLabel'
import Badge from '../components/Badge'
import Field from '../components/Field'
import Modal from '../components/Modal'

type Tab = 'feed' | 'expenses'

interface FeedForm {
  date: string
  feedType: string
  quantity: string
  unit: string
  animalId: string
  cost: string
  notes: string
}

interface ExpenseForm {
  date: string
  category: ExpenseCategory
  description: string
  amount: string
  notes: string
}

const newFeedForm = (animalId = ''): FeedForm => ({
  date: todayISO(),
  feedType: '',
  quantity: '',
  unit: 'kg',
  animalId,
  cost: '',
  notes: '',
})

const newExpenseForm = (): ExpenseForm => ({
  date: todayISO(),
  category: 'veterinary',
  description: '',
  amount: '',
  notes: '',
})

export default function FeedPage() {
  const today = todayISO()
  const { settings } = useSettings()
  const [tab, setTab] = useState<Tab>('feed')
  const [from, setFrom] = useState(addDays(today, -29))
  const [to, setTo] = useState(today)
  const [animalFilter, setAnimalFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')

  const [params, setParams] = useSearchParams()
  const [initialAnimal] = useState(() => params.get('animal') ?? '')
  const [feedOpen, setFeedOpen] = useState(() => params.get('new') !== null)
  const [expenseOpen, setExpenseOpen] = useState(false)
  const [editingFeed, setEditingFeed] = useState<FeedRecord | null>(null)
  const [editingExpense, setEditingExpense] = useState<ExpenseRecord | null>(null)
  const [feedForm, setFeedForm] = useState<FeedForm>(newFeedForm(initialAnimal))
  const [expenseForm, setExpenseForm] = useState<ExpenseForm>(newExpenseForm())
  const [feedError, setFeedError] = useState('')
  const [expenseError, setExpenseError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (params.toString()) setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const animals = useLiveQuery(() => db.animals.toArray(), [], [] as Animal[])
  const feedRecords = useLiveQuery(
    () =>
      db.feed
        .where('date')
        .between(from || '0000-01-01', to || '9999-12-31', true, true)
        .toArray(),
    [from, to],
    [] as FeedRecord[],
  )
  const expenses = useLiveQuery(
    () =>
      db.expenses
        .where('date')
        .between(from || '0000-01-01', to || '9999-12-31', true, true)
        .toArray(),
    [from, to],
    [] as ExpenseRecord[],
  )
  const milk = useLiveQuery(
    () =>
      db.milk
        .where('date')
        .between(from || '0000-01-01', to || '9999-12-31', true, true)
        .toArray(),
    [from, to],
    [] as MilkRecord[],
  )

  const animalById = new Map(animals.map((animal) => [animal.id, animal]))

  const filteredFeed = feedRecords
    .filter((record) => animalFilter === 'all' || record.animalId === animalFilter)
    .sort((a, b) => b.date.localeCompare(a.date))
  const filteredExpenses = expenses
    .filter((record) => categoryFilter === 'all' || record.category === categoryFilter)
    .sort((a, b) => b.date.localeCompare(a.date))

  const feedCost = feedRecords.reduce((sum, record) => sum + (record.cost ?? 0), 0)
  const expenseTotal = expenses.reduce((sum, record) => sum + record.amount, 0)
  const totalCost = feedCost + expenseTotal
  const milkLitres = milk.reduce((sum, record) => sum + record.liters, 0)
  const costPerLitre = milkLitres > 0 ? totalCost / milkLitres : 0

  const categoryTotals = new Map<string, number>()
  for (const expense of expenses) {
    categoryTotals.set(expense.category, (categoryTotals.get(expense.category) ?? 0) + expense.amount)
  }
  const categoryData = Array.from(categoryTotals.entries())
    .map(([category, amount]) => ({
      category,
      amount,
      label: EXPENSE_CATEGORIES.find((item) => item.value === category)?.label ?? category,
    }))
    .sort((a, b) => b.amount - a.amount)
  const maxCategory = categoryData[0]?.amount ?? 0

  const openNewFeed = () => {
    setEditingFeed(null)
    setFeedForm(newFeedForm(initialAnimal))
    setFeedError('')
    setFeedOpen(true)
  }

  const openEditFeed = (record: FeedRecord) => {
    setEditingFeed(record)
    setFeedForm({
      date: record.date,
      feedType: record.feedType,
      quantity: String(record.quantity),
      unit: record.unit,
      animalId: record.animalId ?? '',
      cost: record.cost !== undefined ? String(record.cost) : '',
      notes: record.notes ?? '',
    })
    setFeedError('')
    setFeedOpen(true)
  }

  const closeFeed = () => {
    setFeedOpen(false)
    setEditingFeed(null)
    setFeedError('')
  }

  const openNewExpense = () => {
    setEditingExpense(null)
    setExpenseForm(newExpenseForm())
    setExpenseError('')
    setExpenseOpen(true)
  }

  const openEditExpense = (record: ExpenseRecord) => {
    setEditingExpense(record)
    setExpenseForm({
      date: record.date,
      category: record.category,
      description: record.description,
      amount: String(record.amount),
      notes: record.notes ?? '',
    })
    setExpenseError('')
    setExpenseOpen(true)
  }

  const closeExpense = () => {
    setExpenseOpen(false)
    setEditingExpense(null)
    setExpenseError('')
  }

  const submitFeed = async (event: FormEvent) => {
    event.preventDefault()
    const quantity = parseFloat(feedForm.quantity)
    if (!feedForm.date) {
      setFeedError('Choose the date of the feed record.')
      return
    }
    if (!feedForm.feedType.trim()) {
      setFeedError('Enter the feed type, e.g. grass silage or concentrate.')
      return
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      setFeedError('Enter a quantity greater than zero.')
      return
    }
    const cost = feedForm.cost.trim() ? parseFloat(feedForm.cost) : undefined
    if (cost !== undefined && (!Number.isFinite(cost) || cost < 0)) {
      setFeedError('Enter a valid cost, or leave it blank.')
      return
    }

    setSaving(true)
    try {
      const payload = {
        date: feedForm.date,
        feedType: feedForm.feedType.trim(),
        quantity,
        unit: feedForm.unit,
        animalId: feedForm.animalId || undefined,
        cost,
        notes: feedForm.notes.trim() || undefined,
      }
      if (editingFeed) {
        await db.feed.update(editingFeed.id, payload)
      } else {
        await db.feed.add({ id: newId(), createdAt: new Date().toISOString(), ...payload })
      }
      closeFeed()
    } finally {
      setSaving(false)
    }
  }

  const submitExpense = async (event: FormEvent) => {
    event.preventDefault()
    if (!expenseForm.date) {
      setExpenseError('Choose the expense date.')
      return
    }
    if (!expenseForm.description.trim()) {
      setExpenseError('Add a short description for the expense.')
      return
    }
    const amount = parseFloat(expenseForm.amount)
    if (!Number.isFinite(amount) || amount <= 0) {
      setExpenseError('Enter an amount greater than zero.')
      return
    }

    setSaving(true)
    try {
      const payload = {
        date: expenseForm.date,
        category: expenseForm.category,
        description: expenseForm.description.trim(),
        amount,
        notes: expenseForm.notes.trim() || undefined,
      }
      if (editingExpense) {
        await db.expenses.update(editingExpense.id, payload)
      } else {
        await db.expenses.add({ id: newId(), createdAt: new Date().toISOString(), ...payload })
      }
      closeExpense()
    } finally {
      setSaving(false)
    }
  }

  const exportCurrent = () => {
    if (tab === 'feed') {
      downloadCSV(
        `herdbook-feed-${stamp()}.csv`,
        filteredFeed.map((record) => ({
          Date: record.date,
          Tag: record.animalId ? animalById.get(record.animalId)?.tag ?? '' : '',
          'Feed type': record.feedType,
          Quantity: record.quantity,
          Unit: record.unit,
          Cost: record.cost ?? '',
          Notes: record.notes ?? '',
        })),
      )
    } else {
      downloadCSV(
        `herdbook-expenses-${stamp()}.csv`,
        filteredExpenses.map((record) => ({
          Date: record.date,
          Category: record.category,
          Description: record.description,
          Amount: record.amount,
          Notes: record.notes ?? '',
        })),
      )
    }
  }

  const categoryLabel = (value: string) =>
    EXPENSE_CATEGORIES.find((item) => item.value === value)?.label ?? value

  return (
    <div className="page">
      <PageHeader
        title="Feed & costs"
        subtitle="Rations, feed purchases and farm expenses"
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={exportCurrent}>
              <Download size={16} /> Export CSV
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={tab === 'feed' ? openNewFeed : openNewExpense}
            >
              <Plus size={16} /> {tab === 'feed' ? 'Record feed' : 'Add expense'}
            </button>
          </>
        }
      />

      <div className="stat-grid stat-grid-small">
        <div className="mini-card">
          <span className="mini-label">Feed cost</span>
          <strong>{fmtMoney(feedCost, settings.currency)}</strong>
          <span className="mini-sub">{feedRecords.length} feed records</span>
        </div>
        <div className="mini-card">
          <span className="mini-label">Other expenses</span>
          <strong>{fmtMoney(expenseTotal, settings.currency)}</strong>
          <span className="mini-sub">{expenses.length} expense entries</span>
        </div>
        <div className="mini-card">
          <span className="mini-label">Total costs</span>
          <strong>{fmtMoney(totalCost, settings.currency)}</strong>
          <span className="mini-sub">In selected range</span>
        </div>
        <div className="mini-card">
          <span className="mini-label">Cost per litre</span>
          <strong>{milkLitres > 0 ? fmtMoney(costPerLitre, settings.currency) : '—'}</strong>
          <span className="mini-sub">{fmtNumber(milkLitres, 1)} {settings.milkUnit} recorded</span>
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
        {tab === 'feed' ? (
          <label className="compact-field">
            <span>Animal</span>
            <AnimalSelect
              animals={animals}
              value={animalFilter === 'all' ? '' : animalFilter}
              onChange={(value) => setAnimalFilter(value || 'all')}
              placeholder="All / whole herd"
            />
          </label>
        ) : (
          <label className="compact-field">
            <span>Category</span>
            <select
              className="input"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
            >
              <option value="all">All categories</option>
              {EXPENSE_CATEGORIES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <span className="toolbar-count">
          {tab === 'feed' ? filteredFeed.length : filteredExpenses.length} records
        </span>
      </div>

      <div className="tabs">
        <button
          type="button"
          className={`tab ${tab === 'feed' ? 'active' : ''}`}
          onClick={() => setTab('feed')}
        >
          Feed records <span className="tab-count">{feedRecords.length}</span>
        </button>
        <button
          type="button"
          className={`tab ${tab === 'expenses' ? 'active' : ''}`}
          onClick={() => setTab('expenses')}
        >
          Expenses <span className="tab-count">{expenses.length}</span>
        </button>
      </div>

      {tab === 'feed' ? (
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Feed records</h2>
              <p>Rations and feed purchases with optional cost</p>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={openNewFeed}>
              <Plus size={16} /> Record feed
            </button>
          </div>
          {filteredFeed.length === 0 ? (
            <EmptyState
              icon={Wheat}
              title="No feed records found"
              description="Change the filters or record a feed entry."
            />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Feed type</th>
                    <th className="num">Quantity</th>
                    <th>Animal</th>
                    <th className="num">Cost</th>
                    <th>Notes</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {filteredFeed.slice(0, 300).map((record) => (
                    <tr key={record.id}>
                      <td>{formatDate(record.date)}</td>
                      <td>{record.feedType}</td>
                      <td className="num">
                        {fmtNumber(record.quantity, record.quantity % 1 === 0 ? 0 : 2)} {record.unit}
                      </td>
                      <td>
                        {record.animalId ? (
                          <AnimalLabel animal={animalById.get(record.animalId)} />
                        ) : (
                          <span className="muted">Whole herd</span>
                        )}
                      </td>
                      <td className="num">
                        {record.cost !== undefined ? fmtMoney(record.cost, settings.currency) : '—'}
                      </td>
                      <td className="muted">{record.notes || '—'}</td>
                      <td className="row-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label="Edit feed record"
                          onClick={() => openEditFeed(record)}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          aria-label="Delete feed record"
                          onClick={async () => {
                            if (!window.confirm('Delete this feed record?')) return
                            await db.feed.delete(record.id)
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
      ) : (
        <div className="stack">
          <section className="card">
            <div className="card-head">
              <div>
                <h2>Spending by category</h2>
                <p>Expenses in the selected range</p>
              </div>
            </div>
            {categoryData.length === 0 ? (
              <EmptyState
                icon={Receipt}
                title="No expenses recorded"
                description="Add farm expenses to see where the money goes."
              />
            ) : (
              <div className="category-bars">
                {categoryData.map((item) => (
                  <div className="bar-row" key={item.category}>
                    <span className="bar-label">{item.label}</span>
                    <div className="bar-track">
                      <div
                        className="bar-fill"
                        style={{ width: `${maxCategory > 0 ? (item.amount / maxCategory) * 100 : 0}%` }}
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
                <h2>Expenses</h2>
                <p>Labour, veterinary, utilities and more</p>
              </div>
              <button type="button" className="btn btn-primary btn-sm" onClick={openNewExpense}>
                <Plus size={16} /> Add expense
              </button>
            </div>
            {filteredExpenses.length === 0 ? (
              <EmptyState
                icon={Receipt}
                title="No expenses found"
                description="Change the filters or add an expense."
              />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Category</th>
                      <th>Description</th>
                      <th className="num">Amount</th>
                      <th>Notes</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {filteredExpenses.slice(0, 300).map((record) => (
                      <tr key={record.id}>
                        <td>{formatDate(record.date)}</td>
                        <td>
                          <Badge tone={record.category === 'feed' ? 'green' : 'gray'}>
                            {categoryLabel(record.category)}
                          </Badge>
                        </td>
                        <td>{record.description}</td>
                        <td className="num">{fmtMoney(record.amount, settings.currency)}</td>
                        <td className="muted">{record.notes || '—'}</td>
                        <td className="row-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label="Edit expense"
                            onClick={() => openEditExpense(record)}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn danger"
                            aria-label="Delete expense"
                            onClick={async () => {
                              if (!window.confirm('Delete this expense?')) return
                              await db.expenses.delete(record.id)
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
        </div>
      )}

      <Modal
        open={feedOpen}
        title={editingFeed ? 'Edit feed record' : 'Record feed'}
        subtitle="Feed can be recorded for the whole herd or one animal."
        onClose={closeFeed}
      >
        <form className="form" onSubmit={submitFeed}>
          <div className="form-body">
            {feedError && <div className="form-error">{feedError}</div>}
            <div className="form-grid">
              <Field label="Date" htmlFor="feed-date" required>
                <input
                  id="feed-date"
                  type="date"
                  className="input"
                  value={feedForm.date}
                  onChange={(event) => setFeedForm({ ...feedForm, date: event.target.value })}
                />
              </Field>
              <Field label="Feed type" htmlFor="feed-type" required>
                <input
                  id="feed-type"
                  className="input"
                  value={feedForm.feedType}
                  onChange={(event) => setFeedForm({ ...feedForm, feedType: event.target.value })}
                  placeholder="e.g. Grass silage"
                />
              </Field>
              <Field label="Quantity" htmlFor="feed-quantity" required>
                <input
                  id="feed-quantity"
                  type="number"
                  className="input"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  value={feedForm.quantity}
                  onChange={(event) => setFeedForm({ ...feedForm, quantity: event.target.value })}
                  placeholder="e.g. 850"
                />
              </Field>
              <Field label="Unit" htmlFor="feed-unit">
                <select
                  id="feed-unit"
                  className="input"
                  value={feedForm.unit}
                  onChange={(event) => setFeedForm({ ...feedForm, unit: event.target.value })}
                >
                  {FEED_UNITS.map((unit) => (
                    <option key={unit} value={unit}>
                      {unit}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Animal" htmlFor="feed-animal" hint="Leave blank for a whole-herd ration.">
                <AnimalSelect
                  id="feed-animal"
                  animals={animals}
                  value={feedForm.animalId}
                  onChange={(value) => setFeedForm({ ...feedForm, animalId: value })}
                  placeholder="Whole herd / all animals"
                />
              </Field>
              <Field label="Cost" htmlFor="feed-cost">
                <input
                  id="feed-cost"
                  type="number"
                  className="input"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  value={feedForm.cost}
                  onChange={(event) => setFeedForm({ ...feedForm, cost: event.target.value })}
                  placeholder={`Optional · ${settings.currency}`}
                />
              </Field>
              <Field label="Notes" htmlFor="feed-notes" className="span-2">
                <textarea
                  id="feed-notes"
                  className="input"
                  rows={3}
                  value={feedForm.notes}
                  onChange={(event) => setFeedForm({ ...feedForm, notes: event.target.value })}
                  placeholder="Optional notes…"
                />
              </Field>
            </div>
          </div>
          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={closeFeed}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : editingFeed ? 'Save changes' : 'Add record'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={expenseOpen}
        title={editingExpense ? 'Edit expense' : 'Add expense'}
        subtitle="Track money spent on the farm."
        onClose={closeExpense}
      >
        <form className="form" onSubmit={submitExpense}>
          <div className="form-body">
            {expenseError && <div className="form-error">{expenseError}</div>}
            <div className="form-grid">
              <Field label="Date" htmlFor="expense-date" required>
                <input
                  id="expense-date"
                  type="date"
                  className="input"
                  value={expenseForm.date}
                  onChange={(event) => setExpenseForm({ ...expenseForm, date: event.target.value })}
                />
              </Field>
              <Field label="Category" htmlFor="expense-category" required>
                <select
                  id="expense-category"
                  className="input"
                  value={expenseForm.category}
                  onChange={(event) =>
                    setExpenseForm({ ...expenseForm, category: event.target.value as ExpenseCategory })
                  }
                >
                  {EXPENSE_CATEGORIES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Description" htmlFor="expense-description" required className="span-2">
                <input
                  id="expense-description"
                  className="input"
                  value={expenseForm.description}
                  onChange={(event) =>
                    setExpenseForm({ ...expenseForm, description: event.target.value })
                  }
                  placeholder="e.g. Monthly electricity bill"
                />
              </Field>
              <Field label="Amount" htmlFor="expense-amount" required>
                <input
                  id="expense-amount"
                  type="number"
                  className="input"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  value={expenseForm.amount}
                  onChange={(event) => setExpenseForm({ ...expenseForm, amount: event.target.value })}
                  placeholder={settings.currency}
                />
              </Field>
              <Field label="Notes" htmlFor="expense-notes">
                <input
                  id="expense-notes"
                  className="input"
                  value={expenseForm.notes}
                  onChange={(event) => setExpenseForm({ ...expenseForm, notes: event.target.value })}
                  placeholder="Optional"
                />
              </Field>
            </div>
          </div>
          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={closeExpense}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : editingExpense ? 'Save changes' : 'Add expense'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
