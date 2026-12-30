import { recordKinds, type ProfileRecord } from './catalog'
import type { SiteGroup } from './groups'
import { isCustomKind, type CustomField, type CustomKind } from './custom'
export const places = [
  ['San Francisco', 'CA', 'California', '94103', '415'],
  ['New York', 'NY', 'New York', '10001', '212'],
  ['Austin', 'TX', 'Texas', '78701', '512'],
  ['Chicago', 'IL', 'Illinois', '60601', '312'],
  ['Seattle', 'WA', 'Washington', '98101', '206'],
  ['Boston', 'MA', 'Massachusetts', '02108', '617'],
  ['Miami', 'FL', 'Florida', '33101', '305'],
  ['Denver', 'CO', 'Colorado', '80202', '303'],
]
export const kinds = {
  first: 'First name',
  middle: 'Middle name',
  last: 'Last name',
  name: 'Full name',
  birth: 'Date of birth',
  birthMonth: 'Birth month',
  birthDay: 'Birth day',
  birthYear: 'Birth year',
  age: 'Age',
  gender: 'Gender',
  email: 'Email',
  phone: 'Phone',
  phoneDigits: 'Phone · 10 digits',
  international: 'Phone · +1',
  area: 'Area code',
  telPrefix: 'Local prefix',
  telSuffix: 'Local suffix',
  telLocal: 'Local number',
  dial: 'Dial code',
  username: 'Username',
  password: 'New password',
  street: 'Street address',
  unit: 'Apartment',
  city: 'City',
  state: 'State',
  zip: 'ZIP code',
  country: 'Country',
  visaType: 'Visa type',
  visaExpiry: 'Visa expiration',
  company: 'Company',
  title: 'Job title',
  industry: 'Industry',
  employment: 'Employment status',
  salary: 'Annual income',
  monthly: 'Monthly income',
  netWorth: 'Net worth',
  liquidWorth: 'Liquid net worth',
  deposit: 'Initial deposit',
  dependents: 'Dependents',
  employmentYears: 'Years employed',
  experience: 'Investing experience',
  retirementYear: 'Retirement year',
  funding: 'Source of funds',
  objective: 'Investment objective',
  risk: 'Risk tolerance',
  horizon: 'Time horizon',
  liquidity: 'Liquidity needs',
  frequency: 'Trading frequency',
  marital: 'Marital status',
  relationship: 'Relationship',
  school: 'School',
  symbol: 'Ticker symbol',
  url: 'Website',
  bio: 'Bio',
  text: 'Sample text',
  number: 'Number',
  uuid: 'UUID',
  ip: 'Test IP',
  date: 'Date',
  time: 'Time',
  month: 'Month',
  option: 'Available option',
  avatar: 'Avatar',
  pdf: 'Test PDF',
  ssn: 'Test SSN',
  last4: 'Test SSN · last 4',
  card: 'Test card',
  expiry: 'Test expiry',
  cvv: 'Test CVC',
  choice: 'Test answer',
  check: 'Checkbox',
  ...recordKinds,
  skip: 'Skip',
}
export type Kind = keyof typeof kinds | CustomKind
export function typeName(kind: Kind, fields: CustomField[]) {
  return isCustomKind(kind) ? (fields.find((f) => f.id === kind)?.name ?? 'Unknown type') : kinds[kind]
}
export const sandboxKinds: Kind[] = ['card', 'expiry', 'cvv']
export const ssnKinds: Kind[] = ['ssn', 'last4', 'record.ssn']
export type SiteOptions = {
  profileSamples: boolean
  autoRefill: boolean
  files: boolean
  sandbox: boolean
  ssn: boolean
  ssnFixture: 'zeros' | 'reserved'
  answer: 'Manual' | 'Yes' | 'No'
}
export function loopback(origin: string) {
  return ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(origin).hostname)
}
export const fileKinds: Kind[] = ['pdf', 'avatar']
export const defaults = {
  state: '',
  age: '25–54',
  gender: '',
  domain: 'example.com',
  phone: 'auto',
  size: 512,
}
export type Preferences = typeof defaults
export type Person = {
  id: string
  first: string
  middle: string
  last: string
  name: string
  birth: string
  gender: string
  email: string
  phone: string
  username: string
  password: string
  street: string
  unit: string
  city: string
  state: string
  stateName: string
  zip: string
  company: string
  title: string
  industry: string
  employment: string
  salary: number
  url: string
  bio: string
  uuid: string
  ip: string
}
export type Field = {
  id: number
  label: string
  group?: string
  kind: Kind
  key: string
  filled: boolean
  locked: boolean
  generated: boolean
  keep?: boolean
  repair?: boolean
  widget?: boolean
  simulation?: boolean
  profileSample?: boolean
  zeroOnlySsn?: boolean
  protected: boolean
  file: boolean
  custom: boolean
  allowCustom?: boolean
  error?: string
}
export function isTestAnswer(f: Field) {
  return (f.simulation || f.profileSample) && (f.kind === 'choice' || f.kind === 'check')
}
export type FormInfo = { id: number; name: string; fields: Field[] }
export type Result = {
  forms: FormInfo[]
  undo: boolean
  message?: string
  changed?: number
  issues?: string[]
}
export type Action = 'scan' | 'fill' | 'refill' | 'undo' | 'one' | 'focused' | 'locate' | 'toggleLock'
interface FormTarget {
  form?: number
  replaceManual?: boolean
}
export interface Request extends FormTarget {
  action: Action
  field?: number
  kind?: Kind
}
export type Rules = Record<string, Kind>
export type LaunchMode = 'popup' | 'panel'
export type PanelTarget = { windowId: number; tabId: number; documentId?: string; origin?: string }
export type UiMessage = (Command & { panel?: PanelTarget }) | { action: 'launch'; mode: LaunchMode }
export interface PageRequest extends Request, SiteOptions {
  record: ProfileRecord
  profile: Person
  prefs: Preferences
  rules: Rules
  customValues: Partial<Record<CustomKind, string>>
  origin: string
}
export type Command =
  | { action: 'saveGroup' | 'deleteGroup'; origin: string; group: SiteGroup; previous?: SiteGroup }
  | Request
  | { action: 'site'; options: Partial<SiteOptions> }
  | (FormTarget &
      ({ action: 'new' } | { action: 'load'; id: string } | { action: 'settings'; prefs: Preferences }))
  | { action: 'toggleStar' | 'email' | 'clearRules' }
  | { action: 'delete'; id: string }
  | { action: 'map'; key: string; kind?: Kind }
  | { action: 'saveCustom'; origin: string; field: CustomField; key?: string; previous?: CustomField }
  | { action: 'deleteCustom'; origin: string; previous: CustomField }
export type State = SiteOptions & {
  siteGroups: SiteGroup[]
  group?: SiteGroup
  documentId: string
  record: ProfileRecord
  result: Result
  prefs: Preferences
  profile: Person
  saved: Person[]
  origin: string
  ruleCount: number
  customFields: CustomField[]
}
export function iso(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}
export function yearsOld(birth: string) {
  const today = iso(new Date())
  return +today.slice(0, 4) - Number(birth.slice(0, 4)) - Number(today.slice(5) < birth.slice(5))
}
