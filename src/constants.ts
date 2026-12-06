import type {
  AnimalCategory,
  AnimalStatus,
  BreedingMethod,
  BreedingType,
  ExpenseCategory,
  HealthType,
  MilkSession,
  PregnancyResult,
  Sex,
} from './types'

export const ANIMAL_STATUSES: Array<{ value: AnimalStatus; label: string }> = [
  { value: 'active', label: 'Active' },
  { value: 'sold', label: 'Sold' },
  { value: 'dead', label: 'Dead' },
  { value: 'culled', label: 'Culled' },
]

export const ANIMAL_CATEGORIES: Array<{ value: AnimalCategory; label: string }> = [
  { value: 'cow', label: 'Cow' },
  { value: 'heifer', label: 'Heifer' },
  { value: 'calf', label: 'Calf' },
  { value: 'bull', label: 'Bull' },
  { value: 'steer', label: 'Steer' },
]

/** Starting suggestions. Users can add, rename or delete these in the app. */
export const DEFAULT_SUB_CATEGORIES = [
  'Milking',
  'Dry',
  'Pregnant',
  'Growing',
  'Calf',
  'Bull',
]

export const SEXES: Array<{ value: Sex; label: string }> = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
]

export const HEALTH_TYPES: Array<{ value: HealthType; label: string }> = [
  { value: 'vaccination', label: 'Vaccination' },
  { value: 'treatment', label: 'Treatment' },
  { value: 'illness', label: 'Illness' },
  { value: 'checkup', label: 'Checkup' },
  { value: 'deworming', label: 'Deworming' },
  { value: 'surgery', label: 'Surgery' },
  { value: 'other', label: 'Other' },
]

export const BREEDING_TYPES: Array<{ value: BreedingType; label: string }> = [
  { value: 'heat', label: 'Heat observed' },
  { value: 'service', label: 'Natural service' },
  { value: 'insemination', label: 'Artificial insemination' },
  { value: 'pregnancy_check', label: 'Pregnancy check' },
  { value: 'calving', label: 'Calving' },
  { value: 'abortion', label: 'Abortion' },
  { value: 'other', label: 'Other' },
]

export const BREEDING_METHODS: Array<{ value: BreedingMethod; label: string }> = [
  { value: 'natural', label: 'Natural' },
  { value: 'ai', label: 'Artificial insemination' },
  { value: 'et', label: 'Embryo transfer' },
]

export const PREGNANCY_RESULTS: Array<{ value: PregnancyResult; label: string }> = [
  { value: 'pregnant', label: 'Pregnant' },
  { value: 'open', label: 'Open' },
  { value: 'unknown', label: 'Inconclusive' },
]

export const MILK_SESSIONS: Array<{ value: MilkSession; label: string }> = [
  { value: 'morning', label: 'Morning' },
  { value: 'noon', label: 'Noon' },
  { value: 'evening', label: 'Evening' },
  { value: 'total', label: 'Daily total' },
]

export const EXPENSE_CATEGORIES: Array<{ value: ExpenseCategory; label: string }> = [
  { value: 'feed', label: 'Feed' },
  { value: 'veterinary', label: 'Veterinary' },
  { value: 'labour', label: 'Labour' },
  { value: 'equipment', label: 'Equipment' },
  { value: 'breeding', label: 'Breeding' },
  { value: 'transport', label: 'Transport' },
  { value: 'utilities', label: 'Utilities' },
  { value: 'other', label: 'Other' },
]

export const FEED_UNITS = ['kg', 'lb', 'ton', 'bag', 'bale', 'litre', 'load']

export const COMMON_CURRENCIES = [
  'USD',
  'EUR',
  'GBP',
  'EGP',
  'SAR',
  'AED',
  'KES',
  'ZAR',
  'INR',
  'PKR',
  'BRL',
  'AUD',
  'CAD',
  'NZD',
  'TRY',
]
