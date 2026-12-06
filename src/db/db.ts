import Dexie, { type Table } from 'dexie'
import type {
  Animal,
  BreedingRecord,
  ExpenseRecord,
  FeedRecord,
  HealthRecord,
  MilkRecord,
  WeightRecord,
} from '../types'

class HerdBookDatabase extends Dexie {
  animals!: Table<Animal, string>
  health!: Table<HealthRecord, string>
  breeding!: Table<BreedingRecord, string>
  weights!: Table<WeightRecord, string>
  milk!: Table<MilkRecord, string>
  feed!: Table<FeedRecord, string>
  expenses!: Table<ExpenseRecord, string>

  constructor() {
    super('herdbook')
    this.version(1).stores({
      animals: 'id, tag, name, status, category, sex, birthDate',
      health: 'id, animalId, date, type, withdrawalUntil',
      breeding: 'id, animalId, date, type',
      weights: 'id, animalId, date',
      milk: 'id, animalId, date, session',
      feed: 'id, date, animalId',
      expenses: 'id, date, category',
    })
  }
}

export const db = new HerdBookDatabase()

export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/**
 * Removes every record from every table. Used by the "clear all data" action.
 */
export async function clearAllData(): Promise<void> {
  await db.transaction(
    'rw',
    [db.animals, db.health, db.breeding, db.weights, db.milk, db.feed, db.expenses],
    async () => {
      await db.animals.clear()
      await db.health.clear()
      await db.breeding.clear()
      await db.weights.clear()
      await db.milk.clear()
      await db.feed.clear()
      await db.expenses.clear()
    },
  )
}

/**
 * Removes an animal and every record that belongs to it. Records are deleted in
 * the same transaction so the database can never be left half-cleaned.
 */
export async function deleteAnimalCascade(animalId: string): Promise<void> {
  await db.transaction(
    'rw',
    [db.animals, db.health, db.breeding, db.weights, db.milk, db.feed],
    async () => {
      await db.animals.delete(animalId)
      await db.health.where('animalId').equals(animalId).delete()
      await db.breeding.where('animalId').equals(animalId).delete()
      await db.weights.where('animalId').equals(animalId).delete()
      await db.milk.where('animalId').equals(animalId).delete()
      await db.feed.where('animalId').equals(animalId).delete()
    },
  )
}
