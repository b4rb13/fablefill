import { isRecordKind } from './catalog'
import { isCustomKind } from './custom'
import { iso, yearsOld, type Person, type Kind, type Preferences } from './model'
import { finances, inBand } from './context'
import { norm, references, type Control } from './detect'

// Read just this control's hints. Keep them in the page, out of saved rules.
function phoneHint(el: HTMLInputElement) {
  const field = el.parentElement
  const help =
    field?.querySelectorAll('input,textarea,select').length === 1
      ? field.querySelector('small,p,[role=alert],.error,.hint')?.textContent
      : ''
  return [
    el.placeholder,
    el.title,
    el.validationMessage,
    el.getAttribute('aria-label'),
    el.labels?.[0]?.textContent,
    references(el, 'aria-describedby'),
    references(el, 'aria-errormessage'),
    help,
  ].join(' ')
}

export function numeric(value: number, el: HTMLInputElement, ceiling = Infinity) {
  const attr = (key: 'min' | 'max' | 'step', fallback: number) =>
    el[key] && Number.isFinite(+el[key]) ? +el[key] : fallback
  const min = attr('min', -Infinity),
    max = Math.min(attr('max', Infinity), ceiling)
  if (min > max) return ''
  const step = el.step === 'any' ? 0 : attr('step', 1)
  let n = Math.min(max, Math.max(min, value))
  if (step > 0) {
    const base = attr('min', Number(el.getAttribute('value')) || 0)
    const idx = Math.min(
      Math.floor((max - base) / step + 1e-9),
      Math.max(Math.ceil((min - base) / step - 1e-9), Math.round((n - base) / step)),
    )
    n = base + idx * step
  }
  return String(+n.toFixed(8))
}
function dates(ymd: string, el: HTMLInputElement) {
  if (el.type === 'date') return [ymd]
  const [y, m, d] = ymd.split('-')
  const hint = el.placeholder?.toLowerCase() || ''
  const sep = hint.includes('.') ? '.' : hint.includes('-') ? '-' : '/'
  const local = (hint.startsWith('dd') ? [d, m, y] : hint.startsWith('yy') ? [y, m, d] : [m, d, y]).join(
    sep,
  )
  return [local, ymd, m + '/' + d + '/' + y, m + d + y, d + '/' + m + '/' + y]
}
export function candidates(
  kind: Kind,
  p: Person,
  prefs: Preferences,
  control: Control,
  ceiling?: number,
): string[] {
  if (isRecordKind(kind) || isCustomKind(kind) || kind === 'check' || kind === 'choice') return []
  const el = control as HTMLInputElement
  const [year, month, day] = p.birth.split('-')
  const phone = p.phone
  const area = phone.slice(0, 3),
    prefix = phone.slice(3, 6),
    suffix = phone.slice(-4)
  const masked = '(' + area + ') ' + prefix + '-' + suffix
  const min = el.minLength || 0,
    max = el.maxLength > 0 ? el.maxLength : Infinity
  switch (kind) {
    case 'birth':
      return dates(p.birth, el)
    case 'age':
      return [String(yearsOld(p.birth))]
    case 'birthMonth':
      return [
        month,
        String(+month),
        new Date(2000, +month - 1, 1).toLocaleString('en-US', { month: 'long' }),
      ]
    case 'birthDay':
      return [day, String(+day)]
    case 'birthYear':
      return [year]
    case 'middle':
      return [p.middle, p.middle[0]]
    case 'gender':
      return [p.gender, p.gender[0]]
    case 'phone': {
      const hint = phoneHint(el)
      const international =
        /\+\s*1\b|\+1\d|e\.?164|international|(?:include|with|require[sd]?|enter|add|missing|use)\b.{0,20}country (code|prefix)/i.test(
          hint,
        ) && !/without (?:a |the )?country|no country code/i.test(hint)
      const first = international
        ? '+1' + phone
        : prefs.phone === 'masked' || el.placeholder?.includes('(')
          ? masked
          : prefs.phone === 'international' || el.placeholder?.startsWith('+')
            ? '+1' + phone
            : phone
      return [
        first,
        phone,
        masked,
        '+1' + phone,
        area + '-' + prefix + '-' + suffix,
        area + '.' + prefix + '.' + suffix,
        '1' + phone,
        '+1 ' + masked,
      ]
    }
    case 'phoneDigits':
      return [phone]
    case 'international':
      return ['+1' + phone]
    case 'area':
      return [area]
    case 'telPrefix':
      return [prefix]
    case 'telSuffix':
      return [suffix]
    case 'telLocal':
      return [prefix + suffix, prefix + '-' + suffix]
    case 'dial':
      return ['+1', '1', 'US', 'United States (+1)']
    case 'password': {
      const related = [
        ...(el.form?.querySelectorAll<HTMLInputElement>(
          'input[type=password],input[autocomplete="new-password"]',
        ) ?? []),
      ].filter(
        (field) =>
          field.autocomplete !== 'current-password' &&
          !/\b(ssn|itin|tax id|social security)\b/.test(
            norm([field.id, field.name, field.labels?.[0]?.textContent].join(' ')),
          ),
      )
      const shortest = Math.max(0, min, ...related.map((field) => field.minLength))
      const longest = Math.min(
        max,
        ...related.map((field) => (field.maxLength > 0 ? field.maxLength : Infinity)),
      )
      const pass = (
        p.password +
        'aA7!'.repeat(Math.min(256, Math.max(0, Math.ceil((shortest - p.password.length) / 4))))
      ).slice(0, longest)
      return [pass, ...['@', '#', '$', '*'].map((sym) => pass.replace('!', sym))]
    }
    case 'state':
      return [p.state, p.stateName, p.stateName + ' (' + p.state + ')', p.state + ' - ' + p.stateName]
    case 'country':
      return ['United States', 'US', 'USA', 'United States of America']
    case 'visaType':
      return ['H-1B', 'H1B', 'F-1', 'F1']
    case 'visaExpiry': {
      const date = new Date()
      date.setFullYear(date.getFullYear() + 2)
      return dates(iso(date), el)
    }
    case 'zip':
      return [p.zip, p.zip + '-0001']
    case 'employment':
      return [p.employment, 'Full-time', 'Full time employee']
    case 'dependents':
    case 'liquidWorth':
    case 'netWorth':
    case 'deposit':
    case 'employmentYears':
    case 'experience':
    case 'retirementYear':
      return [numeric(finances(p)[kind], el, ceiling)]
    case 'funding':
      return ['Personal savings', 'Savings', 'Employment income', 'Salary']
    case 'risk':
      return ['Moderate', 'Medium', 'Balanced']
    case 'objective':
      return ['Growth', 'Capital appreciation', 'Long-term growth']
    case 'horizon':
      return ['4–7 years', '5–10 years', '6-10 years', 'Long term']
    case 'liquidity':
      return ['Moderate', 'Medium', 'Somewhat important']
    case 'frequency':
      return [finances(p).experience ? 'Occasionally' : 'Never']
    case 'marital':
      return ['Single', 'Unmarried']
    case 'relationship':
      return ['Friend', 'Sibling']
    case 'school':
      return ['Example College']
    case 'symbol':
      return ['TEST']
    case 'salary':
      return [numeric(p.salary, el)]
    case 'monthly':
      return [numeric(Math.round(p.salary / 12), el)]
    case 'number':
      return [numeric(5, el)]
    case 'option':
      return []
    case 'text':
    case 'bio': {
      const start = kind === 'bio' ? p.bio : 'A sample submission for local QA testing.'
      const filler = ' This is additional test content.'
      return [
        (
          start +
          filler.repeat(Math.max(0, Math.min(300, Math.ceil((min - start.length) / filler.length))))
        ).slice(0, max),
      ]
    }
    case 'date':
    case 'month': {
      let date = iso(new Date()).slice(0, kind === 'month' ? 7 : 10)
      if (el.min && date < el.min) date = el.min
      if (el.max && date > el.max) date = el.max
      return kind === 'date' ? dates(date, el) : [date]
    }
    case 'time':
      return [el.min || '09:00', el.max || '12:00', '00:00']
    case 'ssn':
      return ['000-00-0000', '000000000']
    case 'last4':
      return ['0000']
    case 'card':
      return ['4242424242424242', '4242 4242 4242 4242']
    case 'expiry': {
      const y = String(new Date().getFullYear() + 3)
      return ['12/' + y.slice(-2), y + '-12', '12/' + y]
    }
    case 'cvv':
      return ['123']
    case 'avatar':
    case 'pdf':
    case 'skip':
      return []
    default:
      return [p[kind]]
  }
}
export function chooseOption(options: HTMLOptionElement[], values: string[], kind: Kind) {
  const available = options.filter(
    (o) =>
      o.value &&
      !o.disabled &&
      !o.closest('optgroup[disabled]') &&
      !o.hidden &&
      !/^(select|choose|please select)\b/i.test(o.text.trim()),
  )
  if (kind === 'option') return available[0]
  if (['salary', 'monthly', 'netWorth', 'liquidWorth', 'deposit', 'experience'].includes(kind)) {
    const opt = available.find((o) => inBand(o.text, Number(values[0])))
    if (opt) return opt
  }
  // Normalizing punctuation first would turn A+ and A- into the same option.
  for (const value of values) {
    const exact = available.find((o) =>
      [o.text, o.value].some((item) => item.trim().toLowerCase() === value.trim().toLowerCase()),
    )
    if (exact) return exact
  }
  if (kind === 'record.blood_type' || isCustomKind(kind)) return
  for (const value of values) {
    const match = available.find((o) => [o.text, o.value].some((item) => norm(item) === norm(value)))
    if (match) return match
  }
}
