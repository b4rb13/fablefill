import { personKeys, type RecordKey } from '../../../core/catalog'
import { places, yearsOld } from '../../../core/model'

export const confirmations = {
  confirm_email: 'Confirm email',
  confirm_password: 'Confirm password',
  confirm_ssn: 'Confirm SSN',
  ssn_last4: 'SSN last 4',
}
export type Key = RecordKey | keyof typeof confirmations
export type Values = Partial<Record<Key, string>>
export const numeric: Key[] = [
  'age',
  'id',
  'login_times',
  'online_time_seconds',
  'points',
  'level',
  'number_of_comments',
  'posted_articles',
  'friends',
  'member_hits',
]
const lists: Key[] = ['core_skills', 'tools_software', 'benefits']
export const dates: Key[] = [
  'birthday',
  'account_created',
  'hire_date',
  'expected_graduation',
  'joined_date',
  'first_order_date',
  'last_order_date',
]
const email: Key[] = ['email', 'confirm_email', 'gmail', 'yahoo', 'icloud', 'outlook', 'temp_email']
export const paragraphs: Key[] = [...lists, 'bio', 'user_agent']
const numbers: Key[] = [
  ...numeric,
  'latitude',
  'longitude',
  'year_founded',
  'direct_reports',
  'annual_salary',
  'gpa',
  'credits_earned',
  'enroll_year',
  'orders',
  'lifetime_spend',
  'average_order',
  'last_order_amount',
  'returns',
  'posts_count',
]
export const typeOf = (key: Key) =>
  dates.includes(key)
    ? 'date'
    : numbers.includes(key)
      ? 'number'
      : email.includes(key)
        ? 'email'
        : ['website', 'avatar_url', 'company_website'].includes(key)
          ? 'url'
          : ['password', 'confirm_password'].includes(key)
            ? 'password'
            : ['mobile', 'telephone'].includes(key)
              ? 'tel'
              : ['register_time', 'last_login_time'].includes(key)
                ? 'datetime-local'
                : 'text'
export const options: Partial<Record<Key, string[]>> = {
  gender: ['Female', 'Male'],
  state: places.map((p) => p[1]),
  blood_type: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
  online_now: ['Yes', 'No'],
  subscribed: ['Yes', 'No'],
  allow_notice: ['Yes', 'No'],
  verified: ['Yes', 'No'],
  employment_status: ['Part-time', 'Full-time', 'Unemployed'],
  work_model: ['Remote', 'Hybrid', 'On site'],
  country: ['Canada', 'United States', 'Mexico'],
}
export const radios: Key[] = ['gender', 'subscribed', 'online_now', 'allow_notice', 'verified']
export const patterns: Partial<Record<Key, string>> = {
  middle_initial: '[A-Za-z]',
  zip: '[0-9]{5}',
  postcode: '[0-9]{5}',
  mobile: '[0-9]{3}-[0-9]{3}-[0-9]{4}',
  telephone: '[0-9]{3}-[0-9]{3}-[0-9]{4}',
  password_sha256: '[0-9a-f]{64}',
  ssn: '000-00-0000',
  confirm_ssn: '000-00-0000',
  ssn_last4: '0000',
  guid: '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}',
  license_plate: 'QA-[A-Z]{2}-[0-9]{6}',
  passport: 'TEST-PASS-[0-9]{6}',
  driver_license: 'TEST-[A-Z]{2}-[0-9]{6}',
  ups_tracking: '1Z[A-Z0-9]{16}',
  mac: '02(:[A-F0-9]{2}){5}',
  e164: '\\+1[0-9]{10}',
  device_id: '[0-9A-F]{16}',
  employee_id: 'EMP-[0-9]{6}',
  student_id: 'STU-[0-9]{6}',
  customer_id: 'CUS-[0-9]{6}',
  vin: 'TEST-VIN-[0-9]{6}',
  imei: 'TEST-IMEI-[0-9]{6}',
  country_code: '1',
  locale: '[a-z]{2}-[A-Z]{2}',
  register_ip: '192\\.0\\.2\\.[0-9]{1,3}',
  last_login_ip: '198\\.51\\.100\\.[0-9]{1,3}',
}
export const hints: Partial<Record<Key, string>> = {
  ssn: 'Only zeros are accepted.',
  telephone: '415-555-0100',
  mobile: '415-555-0101',
  password: 'At least 12 characters',
  middle_initial: 'One letter',
  password_sha256: 'Digest of the generated password',
  state_full: 'Must match the state code.',
  id: 'Six digits',
  benefits: 'Comma-separated list',
}
export const limits: Partial<Record<Key, [number, number, number?]>> = {
  id: [100000, 999999],
  age: [18, 110],
  level: [1, 10],
  points: [0, 10000],
  gpa: [0, 4, 0.01],
  latitude: [-90, 90, 0.0001],
  longitude: [-180, 180, 0.0001],
  year_founded: [1800, new Date().getFullYear()],
}
export async function passwordDigest(value: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
function salaryBounds(value: string | undefined, period: 'month' | 'yr') {
  const range = value?.trim().replace(period === 'month' ? /\s*\/\s*month$/i : /\s*\/\s*(yr|year)$/i, '')
  const match = range?.match(/^\$?(\d+|\d{1,3}(?:,\d{3})+)\s*[-–]\s*\$?(\d+|\d{1,3}(?:,\d{3})+)$/)
  if (!match) return
  const pair = match.slice(1).map((n) => Number(n.replaceAll(',', '')))
  if (pair[0] <= pair[1] && pair.every(Number.isSafeInteger)) return pair
}
export function issues(form: HTMLFormElement, v: Values, keys: Key[], digest: string) {
  const errors: Values = {}
  const corrections: Values = {}
  const place = places.find(([, code]) => code === v.state)
  const digits = v.mobile?.replace(/\D/g, '')
  const monthly = salaryBounds(v.salary_range, 'month')
  const annual = salaryBounds(v.annual_salary_range, 'yr')
  const expected: Values = {
    confirm_password: v.password,
    confirm_email: v.email,
    confirm_ssn: v.ssn,
    ssn_last4: v.ssn?.slice(-4),
    password_sha256: digest || undefined,
    age: v.birthday ? String(yearsOld(v.birthday)) : undefined,
    full_name:
      v.given_name && v.middle_initial && v.surname
        ? [v.given_name, v.middle_initial, v.surname].join(' ')
        : undefined,
    state_full: place?.[2],
    zip: place?.[3],
    city: place?.[0],
    postcode: v.zip,
    school_city: v.city,
    major: v.education_major,
    digits,
    dashed: v.mobile,
    dotted: v.mobile?.replaceAll('-', '.'),
    e164: digits && v.country_code ? '+' + v.country_code + digits : undefined,
    area_code: digits?.slice(0, 3),
    domain: v.email?.split('@')[1],
    company_hq: v.city && v.state ? v.city + ', ' + v.state : undefined,
    os: v.system,
    full_address:
      v.street && v.city && v.state && v.zip
        ? v.street + ', ' + v.city + ', ' + v.state + ' ' + v.zip
        : undefined,
    handle: v.username ? '@' + v.username : undefined,
    lifetime_spend: v.orders && v.average_order ? String(+v.orders * +v.average_order) : undefined,
  }
  for (const k of keys) {
    const value = k === 'confirm_password' ? v[k] : v[k]?.trim()
    const el = form.elements.namedItem(k)
    if (!value) errors[k] = 'Required'
    else if (el instanceof HTMLInputElement && !el.validity.valid)
      errors[k] = hints[k] || 'Check the format or range.'
    else if (k === 'password' && value.length < 12) errors[k] = 'Enter at least 12 characters.'
    else if (k === 'password_sha256' && v.password && !digest) errors[k] = 'Checking the password…'
    else if (expected[k] !== undefined && value !== expected[k])
      errors[k] =
        k === 'password_sha256'
          ? 'Digest must match the password.'
          : k.startsWith('confirm_')
            ? 'Values must match.'
            : 'Check the related fields.'
    else if (
      lists.includes(k) &&
      new Set(
        value
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean),
      ).size < 2
    )
      errors[k] = 'Enter at least two different items.'
    else if (k === 'mobile' && value === v.telephone) errors[k] = 'Use a different mobile number.'
    else if (k === 'last_login_time' && v.register_time && value < v.register_time)
      errors[k] = 'Login must follow registration.'
    else if (k === 'last_order_date' && v.first_order_date && value < v.first_order_date)
      errors[k] = 'Check the order dates.'
    else if (k === 'salary_range' && !monthly) errors[k] = 'Enter a range like $4,000 - $5,000.'
    else if (
      k === 'annual_salary_range' &&
      (!annual || (monthly && annual.some((n, i) => monthly[i] * 12 !== n)))
    ) {
      errors[k] = 'Use 12 times each monthly bound.'
    } else if (k === 'annual_salary' && annual && (+value < annual[0] || +value > annual[1])) {
      errors[k] = 'Salary falls outside the range.'
    }
    if (k === 'annual_salary_range' && errors[k] && monthly)
      expected[k] = monthly.map((n) => '$' + (n * 12).toLocaleString('en-US')).join(' - ') + ' / yr'
    if (errors[k] && expected[k] && el instanceof HTMLInputElement) {
      const candidate = el.cloneNode() as HTMLInputElement
      candidate.value = expected[k]
      if (
        candidate.validity.valid &&
        candidate.value.length >= candidate.minLength &&
        candidate.value !== el.value
      )
        corrections[k] = candidate.value
    }
  }
  return { errors, corrections }
}
export function asJSON(v: Values) {
  return Object.fromEntries(
    personKeys.map((k) => {
      let value = v[k]!
      if (k === 'birthday') {
        const [y, m, d] = value.split('-')
        value = +m + '/' + +d + '/' + y
      }
      if (k === 'register_time' || k === 'last_login_time')
        value = value.replace('T', ' ') + (value.length === 16 ? ':00' : '')
      if (k === 'gender') value = value.toLowerCase()
      return [
        k,
        numeric.includes(k)
          ? Number(value)
          : lists.includes(k)
            ? value.split(',').map((s) => s.trim())
            : value,
      ]
    }),
  )
}
