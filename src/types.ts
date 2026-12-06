export type Sex = 'female' | 'male'

export type AnimalStatus = 'active' | 'sold' | 'dead' | 'culled'

export type AnimalCategory = 'cow' | 'heifer' | 'calf' | 'bull' | 'steer'

export interface Animal {
  id: string
  tag: string
  name?: string
  sex: Sex
  breed: string
  category: AnimalCategory
  subCategory?: string
  penNumber?: string
  birthDate?: string
  damId?: string
  sireId?: string
  status: AnimalStatus
  photo?: string
  notes?: string
  createdAt: string
  updatedAt: string
}

export type HealthType =
  | 'vaccination'
  | 'treatment'
  | 'illness'
  | 'checkup'
  | 'deworming'
  | 'surgery'
  | 'other'

export interface HealthRecord {
  id: string
  animalId: string
  date: string
  type: HealthType
  description: string
  product?: string
  dosage?: string
  vet?: string
  withdrawalUntil?: string
  cost?: number
  notes?: string
  createdAt: string
}

export type BreedingType =
  | 'heat'
  | 'service'
  | 'insemination'
  | 'pregnancy_check'
  | 'calving'
  | 'abortion'
  | 'other'

export type BreedingMethod = 'natural' | 'ai' | 'et'

export type PregnancyResult = 'pregnant' | 'open' | 'unknown'

export interface BreedingRecord {
  id: string
  animalId: string
  date: string
  type: BreedingType
  method?: BreedingMethod
  bullOrSemen?: string
  result?: PregnancyResult
  expectedCalving?: string
  calfDetails?: string
  notes?: string
  createdAt: string
}

export interface WeightRecord {
  id: string
  animalId: string
  date: string
  weightKg: number
  bodyCondition?: number
  notes?: string
  createdAt: string
}

export type MilkSession = 'morning' | 'noon' | 'evening' | 'total'

export interface MilkRecord {
  id: string
  animalId: string
  date: string
  session: MilkSession
  liters: number
  notes?: string
  createdAt: string
}

export interface FeedRecord {
  id: string
  date: string
  animalId?: string
  feedType: string
  quantity: number
  unit: string
  cost?: number
  notes?: string
  createdAt: string
}

export type ExpenseCategory =
  | 'feed'
  | 'veterinary'
  | 'labour'
  | 'equipment'
  | 'breeding'
  | 'transport'
  | 'utilities'
  | 'other'

export interface ExpenseRecord {
  id: string
  date: string
  category: ExpenseCategory
  description: string
  amount: number
  notes?: string
  createdAt: string
}

export interface AppSettings {
  farmName: string
  currency: string
  milkUnit: string
  subCategories: string[]
}

export interface BackupFile {
  app: 'HerdBook'
  version: 1
  exportedAt: string
  settings: AppSettings
  data: {
    animals: Animal[]
    health: HealthRecord[]
    breeding: BreedingRecord[]
    weights: WeightRecord[]
    milk: MilkRecord[]
    feed: FeedRecord[]
    expenses: ExpenseRecord[]
  }
}
