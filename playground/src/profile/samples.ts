import { localKeys } from '../../../core/catalog'
import { makeRecord } from '../../../core/record'
import { patterns, type Key, type Values } from './validation'

const sampleKeys: Key[] = [...localKeys, 'online_now', 'ssn', 'confirm_ssn', 'ssn_last4']

// Reuse the generator with the synthetic profile already in the form. In
// particular, the GUID determines which test documents belong to this person.
async function samplesFor(form: HTMLFormElement): Promise<Values> {
  const data = new FormData(form)
  const read = (key: Key) => String(data.get(key) ?? '')
  if (!new RegExp('^' + patterns.guid + '$').test(read('guid')) || !read('state')) return {}
  const record = await makeRecord({
    uuid: read('guid'),
    id: read('id'),
    first: read('given_name'),
    middle: read('middle_initial'),
    last: read('surname'),
    name: read('full_name'),
    birth: read('birthday'),
    gender: read('gender'),
    email: read('email'),
    phone: read('mobile').replace(/\D/g, ''),
    username: read('username'),
    password: read('password'),
    street: read('street'),
    unit: '',
    city: read('city'),
    state: read('state'),
    stateName: read('state_full'),
    zip: read('zip'),
    company: read('company'),
    title: read('job_title'),
    industry: read('industry'),
    employment: read('employment_status'),
    salary: Number(read('annual_salary')),
    url: read('website'),
    bio: read('bio'),
    ip: read('register_ip'),
  })
  return {
    ...Object.fromEntries(localKeys.map((k) => [k, record[k]])),
    online_now: String(record.online_now),
    ssn: String(record.ssn),
    confirm_ssn: String(record.ssn),
    ssn_last4: String(record.ssn).slice(-4),
  }
}

// The website owns only its own unchanged examples. Changing people, undoing
// a fill or switching the option off must leave the user's edits alone.
export async function syncSamples(
  form: HTMLFormElement,
  enabled: boolean,
  previous: Values,
  signal: AbortSignal,
) {
  const next: Values = {}
  const samples = enabled ? await samplesFor(form) : {}
  if (signal.aborted) return next
  for (const key of sampleKeys) {
    const field = form.elements.namedItem(key)
    if (!(field instanceof HTMLInputElement || field instanceof RadioNodeList)) continue
    if (field.value !== (previous[key] ?? '')) continue
    const value = samples[key]
    if (value) {
      field.value = value
      next[key] = value
    } else if (field instanceof RadioNodeList) {
      for (const radio of field) if (radio instanceof HTMLInputElement) radio.checked = false
    } else field.value = ''
  }
  return next
}
