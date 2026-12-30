import {
  extraSections,
  isRecordKind,
  keyOf,
  profileSampleKeys,
  personSections,
} from '../../core/catalog'
import { fileKinds, kinds, type Field, type Kind } from '../../core/model'
import type { CustomField } from '../../core/custom'

// These terms affect the popup search only. They never change detection on a page.
const synonyms: Partial<Record<Kind, string>> = {
  first: 'given name forename fname',
  last: 'surname family name lname',
  middle: 'middle initial',
  name: 'legal name display name',
  birth: 'dob bday birthday birthdate birth date',
  birthMonth: 'dob month mm',
  birthDay: 'dob day dd',
  birthYear: 'dob year yyyy',
  gender: 'sex',
  email: 'email address e mail inbox',
  phone: 'phone number mobile cell telephone tel automatic',
  phoneDigits: 'mobile number digits only numeric unformatted national local phone',
  international: 'international phone number mobile country code intl e164 e.164',
  dial: 'country calling code phone prefix',
  telLocal: 'local phone number 7 digits',
  username: 'user name login handle',
  password: 'passphrase pwd confirm password',
  street: 'address line 1 address1 road',
  unit: 'address line 2 address2 apt suite flat',
  city: 'town locality',
  state: 'province region',
  zip: 'postal code postcode zipcode',
  country: 'nation nationality citizenship',
  visaExpiry: 'visa expiry date',
  company: 'employer business organization organisation',
  title: 'occupation profession position role',
  salary: 'yearly salary pay wages',
  monthly: 'monthly salary pay wages',
  liquidWorth: 'cash assets',
  deposit: 'funding amount',
  objective: 'investment goal',
  funding: 'source of wealth',
  symbol: 'stock',
  url: 'url link homepage',
  bio: 'description biography about me',
  text: 'dummy string lorem description',
  number: 'integer numeric',
  uuid: 'unique identifier random id guid token',
  ip: 'ip address ipv4',
  avatar: 'profile picture photo image upload file png jpeg jpg',
  pdf: 'document upload attachment file',
  ssn: 'social security number tax id tin itin',
  last4: 'social security number last four digits last4 ssn4',
  card: 'credit debit card number cc stripe payment',
  expiry: 'card expiration date exp',
  cvv: 'card security code cvv verification',
  skip: 'ignore exclude leave blank do not fill',
}

function normalize(value: string) {
  return value
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}+]+/gu, ' ')
    .trim()
}

const sections = new Map<string, string>()
for (const [section, keys] of Object.entries({ ...personSections, ...extraSections })) {
  for (const key of keys) sections.set(key, section)
}

function entry(kind: Kind, name: string, section: string, key = '') {
  const label = normalize(name)
  const terms = normalize([label, key, synonyms[kind], section].join(' '))
  return {
    kind,
    name,
    section,
    label,
    key: normalize(key),
    labelWords: label.split(' '),
    words: [...new Set(terms.split(' '))],
  }
}

const index = (Object.keys(kinds) as (keyof typeof kinds)[]).map((kind) => {
  const record = isRecordKind(kind)
  const key = record ? keyOf(kind) : kind
  const section = record ? 'Profile · ' + sections.get(key) : 'Form'
  return entry(kind, kinds[kind], section, key)
})
type Entry = (typeof index)[number]

function allowed(f: Field, kind: Kind) {
  if (kind === f.kind || kind === 'skip') return true
  if (kind === 'choice' || kind === 'check' || fileKinds.includes(kind) !== f.file) return false
  if (
    f.widget &&
    (isRecordKind(kind) || ['password', 'ssn', 'last4', 'card', 'cvv', 'expiry'].includes(kind))
  )
    return false
  return !isRecordKind(kind) || f.simulation || !profileSampleKeys.includes(keyOf(kind))
}

// One insertion, deletion, substitution or transposition. Restrict this to
// longer words so short codes such as ZIP, SSN and +1 stay precise.
function near(a: string, b: string): boolean {
  if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  if (a.length !== b.length)
    return a.slice(i + Number(a.length > b.length)) === b.slice(i + Number(b.length > a.length))
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
  )
}

function rank(entry: Entry, query: string, tokens: string[]) {
  const { label, key, words } = entry
  if (label === query) return 0
  if (key === query || label.replaceAll(' ', '') === query) return 1
  if (label.startsWith(query)) return 2
  let score = 3
  for (const word of tokens) {
    if (entry.labelWords.includes(word)) continue
    if (words.includes(word)) score += 1
    else if (words.some((w) => w.startsWith(word))) score += 2
    else if (word.length >= 3 && words.some((w) => w.includes(word))) score += 4
    else if (words.some((w) => near(word, w))) score += 8
    else return Infinity
  }
  return score
}

export function findTypes(field: Field, input: string, customFields: CustomField[]) {
  const query = normalize(input)
  const custom = field.allowCustom
    ? customFields.map((f) =>
        entry(
          f.id,
          f.name,
          (f.global ? 'Global' : 'This site') + (f.mode === 'pattern' ? ' · Pattern' : ' · Fixed'),
          'custom',
        ),
      )
    : []
  const entries = [...custom, ...index.filter((e) => allowed(field, e.kind))]
  if (!query) {
    const current = entries.find((e) => e.kind === field.kind)
    return current ? [current, ...entries.filter((e) => e !== current)] : entries
  }
  const tokens = query.split(' ')
  return entries
    .map((entry) => ({ entry, score: rank(entry, query, tokens) }))
    .filter((item) => Number.isFinite(item.score))
    .sort((a, b) => a.score - b.score)
    .map((item) => item.entry)
}
