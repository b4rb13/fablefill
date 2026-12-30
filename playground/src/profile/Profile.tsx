import { loopback } from '../../../core/model'
import React, { useEffect, useRef, useState } from 'react'
import { ArrowRight, CheckCircle2, ChevronDown, Download, RotateCcw, ShieldCheck } from 'lucide-react'
import {
  personSections,
  extraSections,
  recordLabel,
  personKeys,
  recordKeys,
  type RecordKey,
} from '../../../core/catalog'
import {
  asJSON,
  confirmations,
  hints,
  issues,
  limits,
  options,
  paragraphs,
  passwordDigest,
  patterns,
  radios,
  typeOf,
  type Key,
  type Values,
} from './validation'
import { syncSamples } from './samples'
import './profile.css'

const hosted = !loopback(location.origin)
// Names such as "orders" and "domain" have several plausible meanings on an
// ordinary website. Ask for the precise generated value for this schema.
const exactFields = new Set<Key>([
  'id',
  'full_name',
  'telephone',
  'country_code',
  'employment_status',
  'salary_range',
  'level',
  'friends',
  'system',
  'digits',
  'prefix',
  'domain',
  'school',
  'grade',
  'orders',
  'returns',
  'handle',
  'category',
  'version',
  'serial',
])
const copies: Partial<Record<RecordKey, Key[]>> = {
  email: ['confirm_email'],
  password: ['confirm_password'],
  ssn: ['confirm_ssn', 'ssn_last4'],
}
const groups = Object.entries({ ...personSections, ...extraSections }).map(([title, keys], i) => ({
  title,
  id: 'profile-part-' + i,
  keys: keys.flatMap<Key>((key) => [key, ...(copies[key] ?? [])]),
}))
function labelFor(k: Key) {
  if (k === 'timezone') return 'Time zone (UTC offset)'
  return k in confirmations
    ? confirmations[k as keyof typeof confirmations]
    : recordLabel(k as RecordKey)
}
const description: Record<string, string> = {
  Contact: 'All provider aliases use reserved example domains. No inbox is created.',
  Account: 'Use generated test credentials only. The digest is checked locally.',
  Documents: 'Use zeros for the SSN and clearly marked test references for documents.',
  Device: 'The VIN and IMEI fields accept labeled placeholders only.',
}
const Field = React.memo(function Field({
  name,
  error,
  correction,
}: {
  name: Key
  error?: string
  correction?: string
}) {
  const id = 'record-' + name,
    label = labelFor(name),
    type = typeOf(name)
  const message = error || hints[name]
  const props = {
    name,
    id,
    'data-fake': hosted && exactFields.has(name) ? 'record.' + name : undefined,
    required: true,
    'aria-invalid': !!error,
    'aria-describedby': message ? id + '-hint' : undefined,
  }
  const wide =
    paragraphs.includes(name) ||
    [
      'password_sha256',
      'street',
      'full_address',
      'company_website',
      'avatar_url',
      'driver_license',
    ].includes(name)
  const [min, max, step] = limits[name] ?? []
  return (
    <div className={'control' + (wide ? '' : ' half')}>
      {radios.includes(name) ? (
        <fieldset>
          <legend>{label}</legend>
          <div className="radios">
            {options[name]!.map((v) => (
              <label key={v}>
                <input {...props} type="radio" id={id + '-' + v} value={v} />
                {v}
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <>
          <label htmlFor={id}>{label}</label>
          {options[name] ? (
            <select {...props} defaultValue="">
              <option value="">Choose…</option>
              {options[name]!.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          ) : paragraphs.includes(name) ? (
            <textarea {...props} rows={2} />
          ) : (
            <input
              {...props}
              type={type}
              min={min ?? (type === 'number' ? 0 : undefined)}
              max={max}
              step={step}
              pattern={patterns[name]}
              minLength={type === 'password' ? 12 : undefined}
              autoComplete={type === 'password' ? 'new-password' : 'off'}
              placeholder={name === 'ssn' ? '000-00-0000' : undefined}
            />
          )}
        </>
      )}
      {message && (
        <small id={id + '-hint'} className={error ? 'error' : ''}>
          {message}
        </small>
      )}
      {error && correction && (
        <button
          type="button"
          className="apply-match"
          aria-label={'Use matching value for ' + label}
          onClick={(e) => {
            const control = e.currentTarget.form!.elements.namedItem(name)
            if (control instanceof HTMLInputElement) {
              control.value = correction
              control.dispatchEvent(new Event('input', { bubbles: true }))
              control.focus()
            }
          }}
        >
          Use matching value
        </button>
      )}
    </div>
  )
})
function goTo(node: HTMLElement | null) {
  node?.focus({ preventScroll: true })
  node?.scrollIntoView({ block: node?.tagName === 'SECTION' ? 'start' : 'center' })
}
export function ProfileForm() {
  const [extended, extend] = useState(false),
    [expanded, expand] = useState(false)
  const [submitted, submit] = useState(false),
    [values, set] = useState<Values>({}),
    [hashed, hash] = useState({ password: '', digest: '' })
  const digest = hashed.password === values.password ? hashed.digest : ''
  const [version, reset] = useState(0)
  const [samples, enableSamples] = useState(false)
  const supplied = useRef<Values>({})
  const lastIssue = useRef<Key | undefined>(undefined)
  const form = useRef<HTMLFormElement>(null)
  const active = extended ? groups : groups.slice(0, Object.keys(personSections).length)
  const keys = active.flatMap((g) => g.keys)
  // Undo can restore the GUID before the original first name, state or password.
  useEffect(() => {
    if (!hosted || (!samples && !Object.keys(supplied.current).length)) return
    const request = new AbortController()
    const node = form.current!
    syncSamples(node, samples, supplied.current, request.signal).then((next) => {
      if (request.signal.aborted) return
      supplied.current = next
      set(Object.fromEntries(new FormData(node)) as Values)
    })
    return () => request.abort()
  }, [samples, values.guid, values.given_name, values.state, values.password, extended, version])
  useEffect(() => {
    let current = true
    const password = values.password
    if (password)
      passwordDigest(password).then((digest) => {
        if (current) hash({ password, digest })
      })
    else hash({ password: '', digest: '' })
    return () => {
      current = false
    }
  }, [values.password])
  const { errors, corrections } = form.current
    ? issues(form.current, values, keys, digest)
    : { errors: Object.fromEntries(keys.map((k) => [k, 'Required'])), corrections: {} as Values }
  const pending = keys.filter((k) => errors[k as Key])
  const complete = keys.length - pending.length
  function update(e: React.FormEvent<HTMLFormElement>) {
    if (e.target instanceof HTMLInputElement && e.target.type === 'checkbox') return
    set(Object.fromEntries(new FormData(form.current!)) as Values)
  }
  function validate() {
    submit(true)
    if (!pending.length) return
    const index = lastIssue.current ? pending.indexOf(lastIssue.current) : -1
    const next = pending[(index + 1) % pending.length]
    lastIssue.current = next
    goTo(form.current!.querySelector('[name="' + next + '"]'))
  }
  function download() {
    const href = URL.createObjectURL(
      new Blob([JSON.stringify(asJSON(values), null, 2)], { type: 'application/json' }),
    )
    const link = document.createElement('a')
    link.href = href
    link.download = 'fablefill-person-' + values.id + '.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(href), 1000)
  }
  const available =
    personKeys.every((k) => !errors[k]) && !Object.keys(confirmations).some((k) => errors[k as Key])
  return (
    <>
      <form
        ref={form}
        key={version}
        className="broker profile-form"
        id="full-profile"
        data-fablefill="simulation"
        name="full-profile"
        aria-label="Full person profile"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          validate()
        }}
        onInput={update}
        onChange={(e) => {
          if (e.target instanceof HTMLSelectElement) update(e)
        }}
      >
        <div className="card sheet broker-intro">
          <div className="topline">
            <h2>Full person profile</h2>
            <button
              type="button"
              className="reset"
              onClick={() => {
                reset((x) => x + 1)
                supplied.current = {}
                lastIssue.current = undefined
                set({})
                submit(false)
              }}
            >
              <RotateCcw size={15} />
              Reset
            </button>
          </div>
          <p className="desc">{personKeys.length} profile fields and four confirmation checks</p>
          <label className="check">
            <input
              type="checkbox"
              checked={extended}
              onChange={(e) => {
                extend(e.target.checked)
                submit(false)
                if (!e.target.checked)
                  set((prev) =>
                    Object.fromEntries(keys.slice(0, personKeys.length + 4).map((k) => [k, prev[k]])),
                  )
              }}
            />
            Include related profiles (+{recordKeys.length - personKeys.length} fields)
          </label>
          <div className="simulation">
            <ShieldCheck size={17} />
            {!hosted
              ? 'Local test only. Use synthetic data throughout.'
              : samples
                ? 'Use synthetic data only. The playground adds test values when you fill a profile. Your manual entries stay in place.'
                : 'Use synthetic data only. In Fablefill, enable Profile samples and Test SSNs before filling. With version 1.0, choose “Add test values” on this page instead.'}
          </div>
          {submitted && !pending.length && (
            <p className="ok" role="status">
              All {complete} checks passed.
            </p>
          )}
        </div>
        {active.map((group, i) => (
          <section
            key={group.id}
            className="card sheet"
            id={group.id}
            aria-labelledby={group.id + '-title'}
            tabIndex={-1}
          >
            <h3 id={group.id + '-title'}>
              <span>{String(i + 1).padStart(2, '0')}</span>
              {group.title}
            </h3>
            {description[group.title] && <p className="desc">{description[group.title]}</p>}
            <div className="grid">
              {group.keys.map((k) => (
                <Field
                  key={k}
                  name={k}
                  error={submitted || values[k] ? errors[k] : undefined}
                  correction={corrections[k]}
                />
              ))}
            </div>
          </section>
        ))}
        <div className="card broker-bottom">
          <span role="status">
            {pending.length ? pending.length + ' to complete' : 'All checks passed'}
          </span>
          <button className="primary">
            Validate form
            <ArrowRight size={16} />
          </button>
        </div>
      </form>
      <aside
        className={'tracker profile-tracker' + (expanded ? ' expanded' : '')}
        aria-label="Profile progress"
      >
        <section className="card rules">
          <div className="topline">
            <h3>Profile</h3>
            <button
              className="details-toggle"
              aria-expanded={expanded}
              onClick={() => expand(!expanded)}
            >
              Sections
              <ChevronDown size={15} />
            </button>
            <span className={'count' + (!pending.length ? ' complete' : '')} aria-live="polite">
              {complete} / {keys.length}
            </span>
          </div>
          <progress value={complete} max={keys.length} aria-label="Completed fields" />
          {hosted && (
            <div className="profile-samples">
              <label className="check">
                <input
                  type="checkbox"
                  form="full-profile"
                  checked={samples}
                  onChange={(e) => enableSamples(e.target.checked)}
                  aria-describedby="sample-help"
                />
                Add test values
              </label>
              <p id="sample-help">
                This page fills protected examples, including mock IDs, test answers and a zero-only SSN.
              </p>
            </div>
          )}
          <button className="primary" onClick={validate}>
            {pending.length ? 'Find next issue' : 'Validate form'}
            <ArrowRight size={15} />
          </button>
          <button className="download" onClick={download} disabled={!available}>
            <Download size={15} />
            Export 112-field JSON
          </button>
          {available && (
            <p>Includes the test password and digest. Extra sections stay in the playground.</p>
          )}
          {active.map((g) => {
            const missing = g.keys.filter((k) => errors[k as Key])
            return (
              <button
                key={g.id}
                className={
                  'jump' +
                  (!missing.length ? ' ok' : missing.some((k) => values[k] || submitted) ? ' error' : '')
                }
                onClick={() => goTo(document.getElementById(g.id))}
              >
                {g.title}
                {missing.length ? (
                  <small>
                    {g.keys.length - missing.length}/{g.keys.length}
                  </small>
                ) : (
                  <CheckCircle2 size={16} />
                )}
              </button>
            )
          })}
        </section>
      </aside>
    </>
  )
}
