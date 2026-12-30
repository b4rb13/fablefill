import { norm, type Control } from './detect'
import { yearsOld, type Person } from './model'

// Derive secondary records from stable profile fields so old saved profiles work too.
export function subject(control: Control) {
  const section = control.closest('fieldset,section,[role=group]')
  const heading =
    section?.querySelector('legend,h2,h3,h4')?.textContent || section?.getAttribute('aria-label') || ''
  const context = norm(
    [control.name, control.id, control.getAttribute('autocomplete'), heading].join(' '),
  )
  if (/\btrusted( contact)?\b|emergency contact|secondary contact|beneficiary/.test(context))
    return 'contact'
  if (/\bmailing\b|\balternate address\b|section mail\b/.test(context)) return 'mailing'
  if (/\bemployer\b|work address|company address|section work\b/.test(context)) return 'work'
  return 'applicant'
}

export function forSubject(profile: Person, scope: ReturnType<typeof subject>): Person {
  if (scope === 'contact') {
    const first = profile.first === 'Jordan' ? 'Avery' : 'Jordan'
    const last = profile.last === 'Brooks' ? 'Chen' : 'Brooks'
    const phone =
      profile.phone.slice(0, 8) + String((+profile.phone.slice(-2) + 37) % 100).padStart(2, '0')
    return {
      ...profile,
      first,
      last,
      name: first + ' ' + last,
      phone,
      email: 'contact.' + profile.username + '@example.com',
    }
  }
  if (scope === 'mailing') return { ...profile, street: '407 Sample Avenue', unit: 'Unit 18' }
  if (scope === 'work') return { ...profile, street: '120 Demo Plaza', unit: 'Suite 400' }
  return profile
}

export function finances(p: Person) {
  const years = Math.max(0, yearsOld(p.birth) - 18)
  return {
    netWorth: p.salary * 3,
    liquidWorth: Math.round(p.salary / 2),
    deposit: 2500,
    dependents: 0,
    employmentYears: Math.min(4, years),
    experience: Math.min(3, years),
    retirementYear: new Date().getFullYear() - Math.min(5, years),
  }
}

// Interpret explicit numeric bands. Ignore opaque option IDs and ambiguous labels.
export function inBand(text: string, amount: number) {
  const label = text.toLowerCase().replace(/[$,\s]/g, '')
  const values = [...label.matchAll(/(\d+(?:\.\d+)?)([km]?)/g)].map(
    ([, n, unit]) => Number(n) * (unit === 'k' ? 1000 : unit === 'm' ? 1000000 : 1),
  )
  if (values.length === 2 && /\d[km]?(?:-|–|—|to)\d/.test(label))
    return values[0] <= amount && amount <= values[1]
  if (values.length !== 1) return false
  if (/^(?:below|under|lessthan|<)/.test(label)) return amount < values[0]
  if (/^(?:upto|≤)|orless$/.test(label)) return amount <= values[0]
  if (/^(?:over|morethan|>)/.test(label)) return amount > values[0]
  if (/\+$|or(more|greater|above)$|^atleast|^≥/.test(label)) return amount >= values[0]
  return false
}
