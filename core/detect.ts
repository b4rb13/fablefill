import { recordKeys, recordLabel, profileSampleKeys, type RecordKey, type RecordKind } from './catalog'
import { loopback, kinds, type Kind } from './model'
export type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | HTMLButtonElement
export const norm = (s: string) =>
  s
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
export function references(el: Element, attr: string) {
  return (el.getAttribute(attr) || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent)
    .join(' ')
    .trim()
    .slice(0, 300)
}
function nearbyLabel(el: Control) {
  // Limit unlinked captions to the immediate field, never a previous control.
  const prev =
    el.previousElementSibling ??
    (el.parentElement?.querySelectorAll('input,textarea,select,button').length === 1
      ? el.parentElement.previousElementSibling
      : null)
  if (
    !prev?.matches('span,label,p,div,strong,b') ||
    prev.matches('[hidden],[role=alert],[aria-hidden=true],label[for]') ||
    prev.querySelector('input,textarea,select,button,a,label[for]') ||
    !prev.getClientRects().length
  )
    return ''
  const text = prev.textContent?.trim() || ''
  return text.length <= 55 ? text : ''
}
export function label(el: Control) {
  const container = el.labels?.[0]?.cloneNode(true) as HTMLElement | undefined
  container
    ?.querySelectorAll('input,select,textarea,button,small,svg,[role=alert]')
    .forEach((n) => n.remove())
  return (
    el.getAttribute('aria-label') ||
    references(el, 'aria-labelledby') ||
    container?.textContent?.trim() ||
    nearbyLabel(el) ||
    el.getAttribute('placeholder') ||
    el.name ||
    el.id ||
    (el instanceof HTMLButtonElement && el.textContent?.trim()) ||
    el.type
  )
    .replace(/\s+/g, ' ')
    .slice(0, 90)
}
const tokens: Record<string, Kind> = {
  'given-name': 'first',
  'additional-name': 'middle',
  'family-name': 'last',
  name: 'name',
  bday: 'birth',
  'bday-day': 'birthDay',
  'bday-month': 'birthMonth',
  'bday-year': 'birthYear',
  sex: 'gender',
  email: 'email',
  tel: 'phone',
  'tel-national': 'phoneDigits',
  'tel-country-code': 'dial',
  'tel-area-code': 'area',
  'tel-local-prefix': 'telPrefix',
  'tel-local-suffix': 'telSuffix',
  'tel-local': 'telLocal',
  username: 'username',
  'new-password': 'password',
  organization: 'company',
  'organization-title': 'title',
  'address-line1': 'street',
  'street-address': 'street',
  'address-line2': 'unit',
  'address-level1': 'state',
  'address-level2': 'city',
  'postal-code': 'zip',
  country: 'country',
  'country-name': 'country',
  url: 'url',
  'cc-number': 'card',
  'cc-name': 'name',
  'cc-exp': 'expiry',
  'cc-csc': 'cvv',
}
const labels: [RegExp, Kind][] = [
  [/\b(ssn|social security)\b.*(last|four|4)|last (4|four).*ssn/, 'last4'],
  [/\b(ssn|itin|tax id)\b|social security/, 'ssn'],
  [/visa expir/, 'visaExpiry'],
  [/visa type/, 'visaType'],
  [/country of birth/, 'country'],
  [/\b(cvv|cvc|cvv2|cvc2|card security code)\b/, 'cvv'],
  [/card (number|no)|cc number/, 'card'],
  [/expir(y|ation)|cc exp/, 'expiry'],
  [/liquid (net worth|assets)/, 'liquidWorth'],
  [/net worth|total assets/, 'netWorth'],
  [/(initial|opening) (deposit|funding|investment)/, 'deposit'],
  [/dependents/, 'dependents'],
  [/years (in|at|employed|with)|tenure/, 'employmentYears'],
  [
    /investing experience|investment experience|trading experience|years of experience|experience with stocks/,
    'experience',
  ],
  [/retirement year|year of retirement/, 'retirementYear'],
  [/source of (funds|income|wealth)|funding source/, 'funding'],
  [/investment (objective|goal)/, 'objective'],
  [/risk tolerance|risk appetite/, 'risk'],
  [/time horizon|investment horizon/, 'horizon'],
  [/liquidity needs/, 'liquidity'],
  [/trading frequency/, 'frequency'],
  [/marital status/, 'marital'],
  [/relationship/, 'relationship'],
  [/school name/, 'school'],
  [/ticker|stock symbol/, 'symbol'],
  [/citizenship|tax residence|tax residency/, 'country'],
  [/firm name/, 'company'],
  [/employer (street|address)/, 'street'],
  [/user ?name|login id|screen name/, 'username'],
  [/e ?mail/, 'email'],
  [/(company|business|organization|organisation|employer) (name|legal)|\bemployer\b/, 'company'],
  [/\b(first|given|fore) ?name\b|\bfname\b/, 'first'],
  [/middle (initial|name)|\bmname\b/, 'middle'],
  [/\b(last|family|sur) ?name\b|\blname\b/, 'last'],
  [/\b(full|legal|your|contact|cardholder) name\b|^name$|name on card/, 'name'],
  [/(birth|dob).*(month)|month of birth/, 'birthMonth'],
  [/(birth|dob).*year|year of birth/, 'birthYear'],
  [/birth day of month|day of birth|dob day/, 'birthDay'],
  [/birth|\bdob\b|\bbday\b/, 'birth'],
  [/\bage\b/, 'age'],
  [/gender|\bsex\b/, 'gender'],
  [/(dial|calling|phone country) code/, 'dial'],
  [/area code/, 'area'],
  [/(phone|tel|local) prefix/, 'telPrefix'],
  [/(phone|tel|local) suffix/, 'telSuffix'],
  [/phone|mobile|\btel\b|fax/, 'phone'],
  [/address (line )?2|address2|apartment|suite|\bapt\b/, 'unit'],
  [/postal|zip ?code|\bzip\b/, 'zip'],
  [/\bcountry\b/, 'country'],
  [/\b(state|province|region)\b/, 'state'],
  [/\b(city|town|locality)\b/, 'city'],
  [/\bstreet|address(1| line 1)?\b/, 'street'],
  [/monthly.*(income|salary|pay)|(income|salary).*monthly/, 'monthly'],
  [/salary|annual pay|\bincome\b/, 'salary'],
  [/occupation|job title|position|^title$/, 'title'],
  [/industry|sector/, 'industry'],
  [/employment|work status/, 'employment'],
  [/website|web site|\burl\b|homepage/, 'url'],
  [/company|business name|organi[sz]ation/, 'company'],
  [/about|bio(graphy)?\b/, 'bio'],
  [/message|notes|description|comment|summary|feedback/, 'text'],
  [/\buuid\b|\bguid\b/, 'uuid'],
  [/\bip\b/, 'ip'],
  [/\bdate\b/, 'date'],
]
export function declarationOptions(options: string[][]) {
  return (
    options.some(([text]) => /^(yes|no)(?:$|[,.!]|\s+i\b)/i.test(text.trim())) ||
    (options.some(([, value]) => /^yes$/i.test(value)) &&
      options.some(([, value]) => /^no$/i.test(value)))
  )
}
function hasDeclarationOptions(el: Control, radios?: HTMLInputElement[]) {
  const options =
    radios?.map((r) => [label(r), r.value]) ??
    (el instanceof HTMLSelectElement ? Array.from(el.options, (o) => [o.text, o.value]) : [])
  // Check every answer, including when the first one is "Prefer to skip".
  return declarationOptions(options)
}
const exact = new Map<string, RecordKey>()
for (const key of recordKeys) {
  for (const alias of [norm(key), norm(recordLabel(key))]) exact.set(alias, key)
}
export function simulation(el: Control) {
  return loopback(location.origin) && el.form?.dataset.fablefill === 'simulation'
}
// The only optional checkbox that can open a branch during a fill.
export function trustedContactSwitch(el: Control) {
  return (
    el.type === 'checkbox' &&
    el.form?.dataset.fablefill === 'simulation' &&
    norm(el.name) === 'add contact' &&
    norm(label(el)) === 'add a trusted contact'
  )
}
const disclosures = new Map([
  ['broker affiliation', 'are you affiliated with a broker dealer'],
  ['control person', 'do you control a publicly traded company'],
  ['politically exposed', 'are you a politically exposed person'],
])
const confirmations = new Map([
  ['contact adult', 'i confirm the test contact is 18 or older'],
  ['consent', 'i confirm this application contains fictional test data only'],
])
// Only named fixtures qualify. A simulation marker alone never makes a hosted
// agreement, optional checkbox or general Yes/No question a test answer.
export function profileSampleKind(
  el: Control,
  radios?: HTMLInputElement[],
): RecordKind | 'choice' | 'check' | undefined {
  if (el.form?.dataset.fablefill !== 'simulation') return
  if (!['', 'off'].includes(el.getAttribute('autocomplete')?.toLowerCase() ?? '')) return
  if (el instanceof HTMLInputElement && el.type === 'checkbox') {
    if (
      trustedContactSwitch(el) ||
      (el.required && confirmations.get(norm(el.name)) === norm(label(el)))
    )
      return 'check'
    return
  }
  if (radios && disclosures.has(norm(el.name))) {
    const group = el.closest('fieldset')
    const question = group?.querySelector('legend')?.textContent
    if (!question || norm(question) !== disclosures.get(norm(el.name))) return
    if (
      radios.length === 2 &&
      ['yes', 'no'].every((answer) =>
        radios.some(
          (r) =>
            r.form === el.form &&
            r.name === el.name &&
            r.required &&
            r.closest('fieldset') === group &&
            norm(r.value) === answer &&
            norm(label(r)) === answer,
        ),
      )
    )
      return 'choice'
    return
  }
  const key = exact.get(norm(el.name))
  if (!key || !profileSampleKeys.includes(key)) return
  const title = radios
    ? el.closest('fieldset')?.querySelector('legend')?.textContent || el.name
    : label(el)
  if (exact.get(norm(title)) !== key) return
  if (['subscribed', 'allow_notice', 'online_now', 'verified'].includes(key)) {
    // These are stored Yes/No attributes, never consent checkboxes.
    const choices =
      radios?.map((r) => [r.value, label(r)]) ??
      (el instanceof HTMLSelectElement
        ? Array.from(el.options, (o) => [o.value, o.text]).filter(([v]) => v)
        : [])
    if (
      choices.length !== 2 ||
      !['yes', 'no'].every((v) => choices.some(([value, text]) => norm(value) === v && norm(text) === v))
    )
      return
  } else if (!['text', 'textarea', 'select-one'].includes(el.type)) return
  return ('record.' + key) as RecordKind
}
// Prefer the usual constraint-aware kinds where they already exist.
const common = new Set([
  'given_name',
  'surname',
  'birth',
  'birthday',
  'age',
  'gender',
  'email',
  'mobile',
  'street',
  'city',
  'state',
  'zip',
  'company',
  'job_title',
  'industry',
  'bio',
  'website',
  'username',
  'password',
  'guid',
  'ssn',
  'country',
  'area_code',
  'annual_salary',
])
const ambiguous = new Set([
  'id',
  'level',
  'prefix',
  'digits',
  'domain',
  'version',
  'serial',
  'category',
  'state',
  'system',
  'verified',
  'orders',
  'returns',
  'grade',
  'company',
  'phone',
  'employment_status',
  'full_name',
  'telephone',
  'salary_range',
  'country_code',
  'mobile',
  'school',
  'handle',
  'friends',
])
export function classify(el: Control, title: string, radios?: HTMLInputElement[]) {
  const raw = [title, el.name, el.id].map(norm)
  const all = raw.join(' ')
  const auto = el.getAttribute('autocomplete')?.toLowerCase().split(' ').at(-1) ?? ''
  const password = el.type === 'password' || auto === 'new-password'
  const local = simulation(el)
  const choose = (kind: Kind) => ({ kind, protected: false })
  const skip = { kind: 'skip' as Kind, protected: true }
  if (el.type === 'checkbox' || el.getAttribute('role') === 'checkbox') {
    if (!el.hasAttribute('required') && el.getAttribute('aria-required') !== 'true') return skip
    if (local) return choose('check')
    if (
      /confirm|consent|agree|accept|terms|certif|attest|authoriz|privacy|policy|notice|subscrib|marketing|acknowledge|declar|waiver|legal|captcha|opt in|over 18/.test(
        all,
      )
    )
      return skip
    return choose('check')
  }
  const key = exact.get(norm(el.name)) ?? exact.get(norm(title))
  if (key && profileSampleKeys.includes(key) && !local) return skip
  const detail =
    key && !common.has(key) && !password && el.type !== 'file'
      ? (('record.' + key) as RecordKind)
      : undefined
  if (local && detail && key && (!ambiguous.has(key) || el.name === key)) return choose(detail)
  if (local && radios && hasDeclarationOptions(el, radios)) return choose('choice')
  // A numeric ID can be masked with type=password. Only an explicit tax label
  // qualifies, and credential signals still take precedence.
  const tax =
    /\b(ssn|itin|tax id|social security( number)?)\b/.test(all) &&
    ['password', 'text', 'tel', 'number'].includes(el.type)
  if (
    tax &&
    (/\b(password|passcode|login|sign in|security code|auth)\b/.test(all) ||
      (password && !['', 'off', 'on'].includes(auto)))
  )
    return skip
  // Keep actual declarations outside the local simulator protected.
  const blocked =
    hasDeclarationOptions(el, radios) ||
    /\b(affiliation|affiliated with|control person|politically exposed|disclosure|attest|attestation|certify|certification|acknowledge|accept terms)\b/.test(
      all,
    ) ||
    el.type === 'search' ||
    ['current-password', 'one-time-code'].includes(auto) ||
    /\b(captcha|recaptcha|otp|mfa|2fa|totp|pin|consent|terms|agree|agreement|authorization|signature|subscribe|unsubscribe|marketing|honeypot|search|coupon|promo|routing|iban|passport)\b|verification code|one time|account number|driver.*licen|current password|old password/.test(
      all,
    ) ||
    (password &&
      !tax &&
      auto !== 'new-password' &&
      !/\b(new|repeat|create|choose|confirm|retype)\b/.test(all) &&
      !el.form?.querySelector(
        'input[autocomplete="new-password"],input[type=password][name*=confirm i][name*=pass i]',
      ))
  if (blocked) return { kind: 'skip' as Kind, protected: true }
  if (tax)
    return choose(
      /\blast (four|4)\b/.test(all) || el.getAttribute('maxlength') === '4' ? 'last4' : 'ssn',
    )
  if (el.type === 'file') {
    const accept = (el as HTMLInputElement).accept.toLowerCase()
    return choose(
      /pdf|resum|document|attachment|statement/.test(all) && (!accept || accept.includes('pdf'))
        ? 'pdf'
        : /image|png|jpg|jpeg/.test(accept) || /image|photo|picture|avatar/.test(all)
          ? 'avatar'
          : accept.includes('pdf')
            ? 'pdf'
            : 'skip',
    )
  }
  if (password) return choose('password')
  if (el.type === 'month' && auto !== 'cc-exp' && !/expir/.test(all)) return choose('month')
  if (el.type === 'time') return choose('time')
  const annotations: Record<string, Kind> = {
    'person.birthday': 'birth',
    'employment.annualSalary': 'salary',
    'person.firstName': 'first',
    'person.lastName': 'last',
  }
  const annotation = el.dataset.fake
  if (annotation && Object.hasOwn(annotations, annotation)) return choose(annotations[annotation])
  if (annotation && Object.hasOwn(kinds, annotation)) return choose(annotation as Kind)
  if (Object.hasOwn(tokens, auto)) return choose(tokens[auto])
  if (detail && key && !ambiguous.has(key)) return choose(detail)
  if (el.type === 'email') return choose('email')
  if (el.type === 'url') return choose('url')
  for (const part of [...raw, norm(el.getAttribute('placeholder') || '')]) {
    const match = labels.find(([re]) => re.test(part))
    if (match) return choose(match[1])
  }
  if (el.type === 'tel') return choose('phone')
  if (['date', 'month', 'time', 'number'].includes(el.type)) return choose(el.type as Kind)
  if (el instanceof HTMLSelectElement || el.type === 'radio') return choose('option')
  return choose('skip')
}
