import type { Animal, BreedingRecord } from '../types'
import { addDays, diffDays, todayISO } from './date'

/** Average bovine gestation length in days. */
export const GESTATION_DAYS = 283

export type ReproStatus = 'pregnant' | 'bred' | 'open' | 'unknown'

export interface ReproState {
  status: ReproStatus
  label: string
  dueDate?: string
  lastDate?: string
  lastType?: BreedingRecord['type']
}

const RELEVANT: BreedingRecord['type'][] = [
  'heat',
  'service',
  'insemination',
  'pregnancy_check',
  'calving',
  'abortion',
]

export function sortBreedingAsc(records: BreedingRecord[]): BreedingRecord[] {
  return records
    .filter((record) => RELEVANT.includes(record.type))
    .slice()
    .sort((a, b) =>
      a.date === b.date ? a.createdAt.localeCompare(b.createdAt) : a.date.localeCompare(b.date),
    )
}

function dueFromServices(records: BreedingRecord[], beforeOrOn?: string): string | undefined {
  for (let index = records.length - 1; index >= 0; index -= 1) {
    const record = records[index]
    if (beforeOrOn && record.date > beforeOrOn) continue
    if (record.type === 'service' || record.type === 'insemination') {
      return record.expectedCalving || addDays(record.date, GESTATION_DAYS)
    }
  }
  return undefined
}

export function computeReproState(allRecords: BreedingRecord[]): ReproState {
  const records = sortBreedingAsc(allRecords)
  const last = records[records.length - 1]
  if (!last) {
    return { status: 'unknown', label: 'No breeding records' }
  }

  const base = { lastDate: last.date, lastType: last.type }

  switch (last.type) {
    case 'pregnancy_check': {
      if (last.result === 'pregnant') {
        return {
          ...base,
          status: 'pregnant',
          label: 'Pregnant',
          dueDate: last.expectedCalving || dueFromServices(records, last.date),
        }
      }
      if (last.result === 'open') return { ...base, status: 'open', label: 'Open' }
      return { ...base, status: 'unknown', label: 'Check inconclusive' }
    }
    case 'service':
    case 'insemination': {
      const dueDate = last.expectedCalving || addDays(last.date, GESTATION_DAYS)
      if (dueDate >= todayISO()) {
        return { ...base, status: 'bred', label: 'Bred — awaiting check', dueDate }
      }
      return { ...base, status: 'open', label: 'Past due — recheck' }
    }
    case 'calving':
      return { ...base, status: 'open', label: 'Fresh / open' }
    case 'abortion':
      return { ...base, status: 'open', label: 'Open after abortion' }
    case 'heat':
      return { ...base, status: 'open', label: 'Cycling / open' }
    default:
      return { ...base, status: 'unknown', label: 'Unknown' }
  }
}

export interface UpcomingCalving {
  animal: Animal
  dueDate: string
  days: number
}

export function upcomingCalvings(
  animals: Animal[],
  records: BreedingRecord[],
  withinDays = 60,
): UpcomingCalving[] {
  const byAnimal = new Map<string, BreedingRecord[]>()
  for (const record of records) {
    const list = byAnimal.get(record.animalId) ?? []
    list.push(record)
    byAnimal.set(record.animalId, list)
  }

  const today = todayISO()
  const result: UpcomingCalving[] = []
  for (const animal of animals) {
    if (animal.sex !== 'female' || animal.status !== 'active') continue
    const state = computeReproState(byAnimal.get(animal.id) ?? [])
    if (!state.dueDate) continue
    if (state.status !== 'pregnant' && state.status !== 'bred') continue
    const days = diffDays(today, state.dueDate)
    if (days >= 0 && days <= withinDays) {
      result.push({ animal, dueDate: state.dueDate, days })
    }
  }
  return result.sort((a, b) => a.days - b.days)
}
