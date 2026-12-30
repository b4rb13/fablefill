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
import './profile.css'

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
const labelFor = (k: Key) =>
  k in confirmations ? confirmations[k as keyof typeof confirmations] : recordLabel(k as RecordKey)
const description: Record<string, string> = {
  Contact: 'All provider aliases use reserved example domains. No inbox is created.',
  Account: 'Use generated test credentials only. The digest is checked locally.',
  Documents: 'Use zeros for the SSN and clearly marked test references for documents.',
  Device: 'The VIN and IMEI fields accept labeled placeholders only.',
}
const Field = React.memo(function Field({ name, error }: { name: Key; error?: string }) {
  const id = 'record-' + name,
    label = labelFor(name),
    type = typeOf(name)
  const message = error || hints[name]
  const props = {
    name,
    id,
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
    [digest, hash] = useState('')
  const [version, reset] = useState(0)
  const form = useRef<HTMLFormElement>(null)
  const active = extended ? groups : groups.slice(0, Object.keys(personSections).length)
  const keys = active.flatMap((g) => g.keys)
  useEffect(() => {
    let current = true
    if (values.password)
      passwordDigest(values.password).then((s) => {
        if (current) hash(s)
      })
    else hash('')
    return () => {
      current = false
    }
  }, [values.password])
  const errors = form.current
    ? issues(form.current, values, keys, digest)
    : Object.fromEntries(keys.map((k) => [k, 'Required']))
  const pending = keys.filter((k) => errors[k as Key])
  const complete = keys.length - pending.length
  function update(e: React.FormEvent<HTMLFormElement>) {
    if (e.target instanceof HTMLInputElement && e.target.type === 'checkbox') return
    set(Object.fromEntries(new FormData(form.current!)) as Values)
  }
  function validate() {
    submit(true)
    if (pending.length) goTo(form.current!.querySelector('[name="' + pending[0] + '"]'))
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
            {loopback(location.origin)
              ? 'Local test only. Use synthetic data throughout.'
              : 'Use synthetic data only. Some sensitive fields require manual input here. Run the playground on localhost to autofill the full profile.'}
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
                <Field key={k} name={k} error={submitted || values[k] ? errors[k] : undefined} />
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
        </section>
      </aside>
    </>
  )
}
