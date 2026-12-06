import { db, newId } from './db'
import type {
  Animal,
  AnimalCategory,
  BreedingRecord,
  ExpenseRecord,
  FeedRecord,
  HealthRecord,
  MilkRecord,
  WeightRecord,
} from '../types'
import { addDays, todayISO } from '../utils/date'

interface AnimalSeed {
  tag: string
  name: string
  sex: 'female' | 'male'
  category: AnimalCategory
  subCategory: string
  penNumber: string
  breed: string
  birthDate: string
  damTag?: string
  sireTag?: string
  notes?: string
}

/**
 * Loads a realistic sample herd so a new installation can be explored
 * immediately. This replaces all existing records (the UI asks first).
 */
export async function seedDemoData(): Promise<void> {
  const createdAt = new Date().toISOString()
  const today = todayISO()

  const seeds: AnimalSeed[] = [
    {
      tag: '1001',
      name: 'Bella',
      sex: 'female',
      category: 'cow',
      subCategory: 'Milking',
      penNumber: 'A1',
      breed: 'Holstein',
      birthDate: addDays(today, -2190),
      notes: 'High-yielding cow, easy to handle.',
    },
    {
      tag: '1002',
      name: 'Daisy',
      sex: 'female',
      category: 'cow',
      subCategory: 'Pregnant',
      penNumber: 'A1',
      breed: 'Holstein',
      birthDate: addDays(today, -2555),
      notes: 'Due with third calf soon.',
    },
    {
      tag: '1003',
      name: 'Rosie',
      sex: 'female',
      category: 'cow',
      subCategory: 'Milking',
      penNumber: 'A2',
      breed: 'Jersey',
      birthDate: addDays(today, -1640),
      notes: 'Good butterfat, calm temperament.',
    },
    {
      tag: '1004',
      name: 'Luna',
      sex: 'female',
      category: 'cow',
      subCategory: 'Dry',
      penNumber: 'A2',
      breed: 'Jersey',
      birthDate: addDays(today, -1180),
    },
    {
      tag: '1005',
      name: 'Clover',
      sex: 'female',
      category: 'heifer',
      subCategory: 'Growing',
      penNumber: 'B1',
      breed: 'Holstein',
      birthDate: addDays(today, -640),
      damTag: '1001',
      sireTag: '2001',
    },
    {
      tag: '1006',
      name: 'Maple',
      sex: 'female',
      category: 'heifer',
      subCategory: 'Pregnant',
      penNumber: 'B1',
      breed: 'Jersey',
      birthDate: addDays(today, -480),
      damTag: '1003',
      sireTag: '2001',
    },
    {
      tag: '1007',
      name: 'Storm',
      sex: 'female',
      category: 'calf',
      subCategory: 'Calf',
      penNumber: 'C1',
      breed: 'Holstein',
      birthDate: addDays(today, -180),
      damTag: '1002',
      sireTag: '2001',
    },
    {
      tag: '1008',
      name: 'Ginger',
      sex: 'female',
      category: 'cow',
      subCategory: 'Milking',
      penNumber: 'A3',
      breed: 'Ayrshire',
      birthDate: addDays(today, -1900),
    },
    {
      tag: '1009',
      name: 'Poppy',
      sex: 'female',
      category: 'heifer',
      subCategory: 'Growing',
      penNumber: 'B2',
      breed: 'Holstein',
      birthDate: addDays(today, -420),
      damTag: '1004',
      sireTag: '2001',
    },
    {
      tag: '2001',
      name: 'Duke',
      sex: 'male',
      category: 'bull',
      subCategory: 'Bull',
      penNumber: 'D1',
      breed: 'Holstein',
      birthDate: addDays(today, -2400),
      notes: 'Herd sire — used for natural service.',
    },
  ]

  const animals: Animal[] = seeds.map((seed) => ({
    id: newId(),
    tag: seed.tag,
    name: seed.name,
    sex: seed.sex,
    category: seed.category,
    subCategory: seed.subCategory,
    penNumber: seed.penNumber,
    breed: seed.breed,
    birthDate: seed.birthDate,
    status: 'active',
    notes: seed.notes,
    createdAt,
    updatedAt: createdAt,
  }))

  const byTag = new Map(animals.map((animal) => [animal.tag, animal]))

  for (const seed of seeds) {
    const animal = byTag.get(seed.tag)
    if (!animal) continue
    if (seed.damTag) animal.damId = byTag.get(seed.damTag)?.id
    if (seed.sireTag) animal.sireId = byTag.get(seed.sireTag)?.id
  }

  const milk: MilkRecord[] = []
  const lactating = [
    { tag: '1001', base: 13.5 },
    { tag: '1002', base: 12.2 },
    { tag: '1003', base: 9.4 },
    { tag: '1004', base: 10.8 },
    { tag: '1008', base: 11.1 },
  ]

  for (let day = 14; day >= 0; day -= 1) {
    const date = addDays(today, -day)
    for (const cow of lactating) {
      const animal = byTag.get(cow.tag)
      if (!animal) continue
      for (const session of ['morning', 'evening'] as const) {
        const factor = session === 'morning' ? 1 : 0.86
        const variation = (Math.random() - 0.5) * 1.8
        const liters = Math.max(2, Math.round((cow.base * factor + variation) * 10) / 10)
        milk.push({
          id: newId(),
          animalId: animal.id,
          date,
          session,
          liters,
          createdAt,
        })
      }
    }
  }

  const health: HealthRecord[] = []
  const addHealth = (
    tag: string,
    date: string,
    type: HealthRecord['type'],
    description: string,
    extra: Partial<HealthRecord> = {},
  ) => {
    const animal = byTag.get(tag)
    if (!animal) return
    health.push({
      id: newId(),
      animalId: animal.id,
      date,
      type,
      description,
      createdAt,
      ...extra,
    })
  }

  addHealth('1001', addDays(today, -12), 'treatment', 'Mastitis — left rear quarter', {
    product: 'Intramammary antibiotic',
    dosage: '1 tube twice daily for 3 days',
    vet: 'Dr. Hana',
    withdrawalUntil: addDays(today, 3),
    cost: 45,
  })
  addHealth('1001', addDays(today, -70), 'vaccination', 'BVD + IBR booster', {
    product: 'Bovidec',
    vet: 'Dr. Hana',
    cost: 12,
  })
  addHealth('1002', addDays(today, -70), 'vaccination', 'BVD + IBR booster', {
    product: 'Bovidec',
    vet: 'Dr. Hana',
    cost: 12,
  })
  addHealth('1003', addDays(today, -70), 'vaccination', 'BVD + IBR booster', {
    product: 'Bovidec',
    vet: 'Dr. Hana',
    cost: 12,
  })
  addHealth('1004', addDays(today, -40), 'deworming', 'Routine herd deworming', {
    product: 'Eprinex',
    dosage: '10 ml topical',
    cost: 18,
  })
  addHealth('1007', addDays(today, -20), 'checkup', 'Calf health check — healthy', {
    vet: 'Dr. Hana',
  })
  addHealth('1005', addDays(today, -15), 'vaccination', 'Clostridial vaccine first dose', {
    product: 'Covexin 8',
    cost: 9,
  })
  addHealth('1008', addDays(today, -8), 'treatment', 'Lameness — right hind foot', {
    product: 'Foot wrap + anti-inflammatory',
    dosage: 'Single dose',
    vet: 'Dr. Hana',
    withdrawalUntil: addDays(today, 7),
    cost: 30,
  })

  const breeding: BreedingRecord[] = []
  const addBreeding = (
    tag: string,
    date: string,
    type: BreedingRecord['type'],
    extra: Partial<BreedingRecord> = {},
  ) => {
    const animal = byTag.get(tag)
    if (!animal) return
    breeding.push({
      id: newId(),
      animalId: animal.id,
      date,
      type,
      createdAt,
      ...extra,
    })
  }

  addBreeding('1001', addDays(today, -240), 'insemination', {
    method: 'ai',
    bullOrSemen: 'Holstein bull 7HO1420',
    expectedCalving: addDays(today, 43),
  })
  addBreeding('1001', addDays(today, -180), 'pregnancy_check', {
    result: 'pregnant',
    expectedCalving: addDays(today, 43),
    notes: 'Confirmed by ultrasound.',
  })
  addBreeding('1002', addDays(today, -250), 'service', {
    method: 'natural',
    bullOrSemen: 'Duke (2001)',
    expectedCalving: addDays(today, 33),
  })
  addBreeding('1002', addDays(today, -190), 'pregnancy_check', {
    result: 'pregnant',
    expectedCalving: addDays(today, 33),
  })
  addBreeding('1003', addDays(today, -60), 'insemination', {
    method: 'ai',
    bullOrSemen: 'Jersey bull 7JE1180',
  })
  addBreeding('1003', addDays(today, -25), 'pregnancy_check', {
    result: 'pregnant',
  })
  addBreeding('1004', addDays(today, -100), 'calving', {
    calfDetails: 'Heifer calf, unassisted',
  })
  addBreeding('1004', addDays(today, -55), 'insemination', {
    method: 'ai',
    bullOrSemen: 'Jersey bull 7JE1180',
  })
  addBreeding('1008', addDays(today, -90), 'insemination', {
    method: 'ai',
    bullOrSemen: 'Ayrshire bull 7AY095',
  })
  addBreeding('1008', addDays(today, -10), 'pregnancy_check', {
    result: 'open',
    notes: 'Recheck in 3 weeks or rebreed.',
  })
  addBreeding('1005', addDays(today, -5), 'heat', {
    notes: 'Standing heat observed in the morning.',
  })

  const weights: WeightRecord[] = []
  const weightPlans = [
    { tag: '1001', current: 615, monthlyGain: 0 },
    { tag: '1002', current: 640, monthlyGain: 0 },
    { tag: '1003', current: 450, monthlyGain: 0 },
    { tag: '1004', current: 468, monthlyGain: 2 },
    { tag: '1005', current: 372, monthlyGain: 18 },
    { tag: '1006', current: 310, monthlyGain: 16 },
    { tag: '1007', current: 132, monthlyGain: 20 },
    { tag: '1008', current: 545, monthlyGain: 0 },
    { tag: '2001', current: 860, monthlyGain: 0 },
  ]

  for (const plan of weightPlans) {
    const animal = byTag.get(plan.tag)
    if (!animal) continue
    for (let monthsAgo = 6; monthsAgo >= 0; monthsAgo -= 1) {
      const date = addDays(today, -monthsAgo * 30)
      const noise = (Math.random() - 0.5) * 8
      const weightKg = Math.max(
        40,
        Math.round(plan.current - plan.monthlyGain * monthsAgo + noise),
      )
      weights.push({
        id: newId(),
        animalId: animal.id,
        date,
        weightKg,
        bodyCondition: animal.category === 'cow' ? 3 : undefined,
        createdAt,
      })
    }
  }

  const feed: FeedRecord[] = []
  for (let day = 0; day < 12; day += 1) {
    const isSilage = day % 2 === 0
    feed.push({
      id: newId(),
      date: addDays(today, -day),
      feedType: isSilage ? 'Grass silage' : 'Dairy concentrate',
      quantity: isSilage ? 850 : 240,
      unit: 'kg',
      cost: isSilage ? 110 : 185,
      notes: 'Herd ration',
      createdAt,
    })
  }

  const expenses: ExpenseRecord[] = [
    {
      id: newId(),
      date: addDays(today, -3),
      category: 'labour',
      description: 'Farm worker wages',
      amount: 1200,
      createdAt,
    },
    {
      id: newId(),
      date: addDays(today, -10),
      category: 'utilities',
      description: 'Electricity and water',
      amount: 260,
      createdAt,
    },
    {
      id: newId(),
      date: addDays(today, -25),
      category: 'equipment',
      description: 'Milking liner replacement',
      amount: 180,
      createdAt,
    },
    {
      id: newId(),
      date: addDays(today, -35),
      category: 'transport',
      description: 'Milk collection fees',
      amount: 90,
      createdAt,
    },
    {
      id: newId(),
      date: addDays(today, -60),
      category: 'breeding',
      description: 'Semen straws',
      amount: 150,
      createdAt,
    },
  ]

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

      await db.animals.bulkAdd(animals)
      if (health.length) await db.health.bulkAdd(health)
      if (breeding.length) await db.breeding.bulkAdd(breeding)
      if (weights.length) await db.weights.bulkAdd(weights)
      if (milk.length) await db.milk.bulkAdd(milk)
      if (feed.length) await db.feed.bulkAdd(feed)
      if (expenses.length) await db.expenses.bulkAdd(expenses)
    },
  )
}
