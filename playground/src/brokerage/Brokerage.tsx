import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  FileCheck2,
  FlaskConical,
  RotateCcw,
  Upload,
  X,
  ShieldCheck,
  Landmark,
} from 'lucide-react'
import { loopback, places } from '../../../core/model'
import { checkDocument, issue, sections, type Answers, type Evidence, type Field } from './application'
import './brokerage.css'

function City({ state, ...props }: React.SelectHTMLAttributes<HTMLSelectElement> & { state: string }) {
  const [loaded, setLoaded] = useState('')
  useEffect(() => {
    if (!state) return
    const timer = setTimeout(() => setLoaded(state), 240)
    return () => clearTimeout(timer)
  }, [state])
  const ready = state && loaded === state
  const city = places.find((p) => p[2] === state)?.[0]
  return (
    <select {...props} disabled={!ready} aria-busy={!!state && !ready}>
      <option value="">
        {!state ? 'Choose state first' : ready ? 'Choose city' : 'Loading cities…'}
      </option>
      {ready && city && <option>{city}</option>}
    </select>
  )
}
const groupId = (group: string) => 'section-' + group
const testErrors = {
  confirmEmail: 'mismatch@invalid.example',
  homeZip: '00000',
  ssnLast4: '1234',
  initialDeposit: '150',
}
function jump(name: string) {
  const node =
    document.querySelector<HTMLElement>('#brokerage [name="' + name + '"]:not(:disabled)') ||
    document.getElementById(groupId(name))
  node?.focus({ preventScroll: true })
  node?.scrollIntoView({ block: node?.tagName === 'SECTION' ? 'start' : 'center' })
}

function Application({ reset }: { reset: () => void }) {
  const [answers, setAnswers] = useState<Answers>({})
  const [documents, setDocuments] = useState<Record<string, Evidence>>({})
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [submitted, submit] = useState(false)
  const [rejected, reject] = useState(false)
  const [done, finish] = useState(false)
  const [detailsOpen, expand] = useState(false)
  const [originals, saveOriginals] = useState<Answers>()
  const dialog = useRef<HTMLDialogElement>(null)
  const groups = sections(answers)
  const fields = groups.flatMap((s) => s.fields)
  const errors = Object.fromEntries(fields.map((f) => [f.name, issue(f, answers, documents)]))
  const required = fields.filter((f) => !f.optional || answers[f.name])
  const pending = required.filter((f) => errors[f.name])
  const progress = required.length - pending.length

  function change(name: string, value: string) {
    finish(false)
    if (name === 'brokerAffiliation' && value !== 'Yes')
      setDocuments(({ firmLetter, ...other }) => other)
    if (name === 'proofAddress' && value) reject(false)
    setAnswers((prev) => {
      const next = { ...prev, [name]: value }
      if (name === 'homeState') delete next.homeCity
      if (name === 'mailingState') delete next.mailingCity
      // Discard values from hidden branches, including disclosure follow-ups.
      const active = new Set(sections(next).flatMap((s) => s.fields.map((f) => f.name)))
      return Object.fromEntries(Object.entries(next).filter(([key]) => active.has(key)))
    })
  }
  async function inspect(input: HTMLInputElement, f: Field) {
    const file = input.files?.[0]
    change(f.name, file?.name || '')
    setDocuments((prev) => ({ ...prev, [f.name]: { error: 'Checking file…' } }))
    if (!file) return
    const result = await checkDocument(file, f.accept!).catch(() => ({
      error: 'Could not decode this file.',
    }))
    if (input.isConnected && input.files?.[0] === file)
      setDocuments((prev) => ({ ...prev, [f.name]: result }))
  }
  function requestProof() {
    dialog.current?.close()
    const input = document.querySelector<HTMLInputElement>('#broker-proofAddress')!
    input.value = ''
    setDocuments(({ proofAddress, ...rest }) => ({ ...rest, rejectedProof: proofAddress }))
    change('proofAddress', '')
    reject(true)
    jump('proofAddress')
  }
  function simulateErrors() {
    const names = Object.keys(testErrors)
    finish(false)
    if (!originals) {
      saveOriginals(Object.fromEntries(names.map((key) => [key, answers[key]])))
      setAnswers({ ...answers, ...testErrors })
      jump('ssnLast4')
    } else {
      // Preserve any manual fixes made after the simulation began.
      const restore = Object.entries(testErrors).filter(([k, bad]) => answers[k] === bad)
      setAnswers({ ...answers, ...Object.fromEntries(restore.map(([key]) => [key, originals[key]])) })
      saveOriginals(undefined)
    }
  }
  function review() {
    submit(true)
    if (pending.length) {
      const name = pending[0].name
      jump(
        name.endsWith('City') && !answers[name.replace('City', 'State')]
          ? name.replace('City', 'State')
          : name,
      )
    } else dialog.current?.showModal()
  }
  function renderField(f: Field) {
    const { name, type } = f
    const id = 'broker-' + name
    const value = answers[name] || ''
    const error = errors[name] && (touched[name] || submitted || value) ? errors[name] : ''
    const msg =
      rejected && name === 'proofAddress' ? 'Simulated rejection. Attach a replacement PDF.' : error
    const attrs = {
      id,
      name,
      required: !f.optional,
      autoComplete: f.auto ?? 'off',
      'aria-invalid': !!msg,
      'aria-describedby': msg || f.hint ? id + '-help' : undefined,
      onBlur: () => setTouched((prev) => ({ ...prev, [name]: true })),
    }
    const common = {
      ...attrs,
      value,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
        change(name, e.target.value),
    }
    return (
      <div className={'control' + (f.full ? '' : ' half')} key={name}>
        {type === 'radio' ? (
          <fieldset>
            <legend>{f.label}</legend>
            <div className="radios">
              {f.options!.map((v) => (
                <label key={v}>
                  <input
                    {...attrs}
                    id={id + '-' + v}
                    type="radio"
                    checked={value === v}
                    onInput={(e) => {
                      if (!e.currentTarget.checked) change(name, '')
                    }}
                    value={v}
                    onChange={() => change(name, v)}
                  />
                  {v}
                </label>
              ))}
            </div>
          </fieldset>
        ) : type === 'checkbox' ? (
          <label className="check">
            <input
              {...attrs}
              type="checkbox"
              checked={!!value}
              onChange={(e) => change(name, e.target.checked ? 'yes' : '')}
            />
            {f.label}
          </label>
        ) : (
          <>
            <label htmlFor={id}>
              {f.label}
              {f.optional && <span> (optional)</span>}
            </label>
            {type === 'select' ? (
              name.endsWith('City') ? (
                <City
                  {...common}
                  key={answers[name.replace('City', 'State')]}
                  state={answers[name.replace('City', 'State')]}
                />
              ) : (
                <select {...common}>
                  <option value="">Choose…</option>
                  {f.options!.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              )
            ) : type === 'file' ? (
              <div className={'file' + (msg ? ' bad' : '')}>
                {msg ? (
                  <CircleAlert size={21} className="error" />
                ) : value ? (
                  <FileCheck2 size={21} />
                ) : (
                  <Upload size={21} />
                )}
                <span>
                  {value || 'Choose file'}
                  {value && documents[name]?.info && <small>{documents[name].info}</small>}
                </span>
                <input
                  type="file"
                  {...attrs}
                  accept={f.accept}
                  onChange={(e) => inspect(e.currentTarget, f)}
                />
              </div>
            ) : (
              <input
                {...common}
                type={type || 'text'}
                placeholder={f.placeholder}
                pattern={f.pattern}
                min={f.min}
                max={f.max}
                step={f.step}
                maxLength={name === 'middleName' ? 1 : undefined}
              />
            )}
          </>
        )}
        {(msg || f.hint) && (
          <small id={id + '-help'} className={msg ? 'error' : ''}>
            {msg || f.hint}
          </small>
        )}
      </div>
    )
  }
  return (
    <>
      <form
        className="broker"
        id="brokerage"
        data-fablefill="simulation"
        aria-label="Individual brokerage application"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          review()
        }}
      >
        <div className="card sheet broker-intro">
          <div className="topline">
            <h2>Brokerage application</h2>
            <button type="button" className="reset" onClick={reset}>
              <RotateCcw size={15} />
              Reset
            </button>
          </div>
          <p className="desc">Individual cash account · US resident</p>
          <div className="simulation">
            <ShieldCheck size={17} />
            Local simulation. Use fictional data and sample files only.
          </div>
          {done && (
            <p className="ok" role="status">
              Simulation complete. No account was opened.
            </p>
          )}
        </div>
        {groups.map((group, i) => (
          <section
            key={group.name}
            className="card sheet"
            id={groupId(group.name)}
            tabIndex={-1}
            aria-labelledby={group.name + '-title'}
          >
            <h3 id={group.name + '-title'}>
              <span>{String(i + 1).padStart(2, '0')}</span>
              {group.title}
            </h3>
            {group.intro && <p className="desc">{group.intro}</p>}
            <div className="grid">{group.fields.map(renderField)}</div>
          </section>
        ))}
        <div className="card broker-bottom">
          <span role="status">
            {pending.length
              ? pending.length + ' to complete'
              : done
                ? 'Simulation complete'
                : 'Ready for review'}
          </span>
          <button className="primary">
            Review application
            <ArrowRight size={16} />
          </button>
        </div>
      </form>
      <aside className={'tracker' + (detailsOpen ? ' expanded' : '')} aria-label="Application progress">
        <section className="card rules">
          <div className="topline">
            <h3>Application</h3>
            <button
              type="button"
              className="details-toggle"
              aria-expanded={detailsOpen}
              onClick={() => expand(!detailsOpen)}
            >
              Sections <ChevronDown size={15} />
            </button>
            <span className={'count' + (!pending.length ? ' complete' : '')} aria-live="polite">
              {progress} / {required.length}
            </span>
          </div>
          <progress aria-label="Complete fields" value={progress} max={required.length} />
          {groups.map((s) => {
            const visible = s.fields.filter((f) => !f.optional || answers[f.name])
            const missing = visible.filter((f) => errors[f.name])
            const invalid = missing.some((f) => answers[f.name] || submitted)
            return (
              <button
                key={s.name}
                className={
                  'jump' + (invalid ? ' error' : visible.length && !missing.length ? ' ok' : '')
                }
                onClick={() => jump(s.name)}
              >
                {s.title}
                {!visible.length ? (
                  <small>Optional</small>
                ) : !missing.length ? (
                  <CheckCircle2 size={16} />
                ) : (
                  <small>
                    {invalid && <CircleAlert size={13} />} {visible.length - missing.length}/
                    {visible.length}
                  </small>
                )}
              </button>
            )
          })}
          <button className="primary" onClick={review}>
            {pending.length ? 'Find next issue' : 'Review application'}
            <ArrowRight size={15} />
          </button>
        </section>
        <div className="tip">
          <div>
            <FlaskConical size={16} />
            Test this form
          </div>
          <p>
            In Fablefill, enable sample files and test SSNs.{' '}
            {loopback(location.origin)
              ? 'Test answers fill the disclosures and required checkboxes.'
              : 'Answer disclosures and check confirmations yourself. Automatic answers are available on localhost.'}
          </p>
          <p>
            Choose Yes + confirm before filling to try every follow-up. Choose Manual to answer yourself.
          </p>
          <button
            type="button"
            onClick={requestProof}
            disabled={!answers.proofAddress || !!errors.proofAddress}
          >
            Simulate rejected proof
          </button>
          <button
            type="button"
            onClick={simulateErrors}
            disabled={!originals && Object.keys(testErrors).some((k) => !!errors[k])}
          >
            {originals ? 'Restore test values' : 'Introduce four errors'}
          </button>
        </div>
      </aside>
      <dialog className="broker-review" ref={dialog} aria-labelledby="review-title">
        <div className="topline">
          <h2 id="review-title">
            <Landmark size={20} /> Review application
          </h2>
          <button aria-label="Close review" onClick={() => dialog.current?.close()}>
            <X size={20} />
          </button>
        </div>
        <p>No data will be sent. Review each section of this local test.</p>
        {groups.map((s) => (
          <section key={s.name}>
            <div className="topline">
              <h3>{s.title}</h3>
              <button
                onClick={() => {
                  dialog.current?.close()
                  jump(s.name)
                }}
              >
                Edit
              </button>
            </div>
            <dl>
              {s.fields
                .filter((f) => answers[f.name])
                .map((f) => (
                  <div key={f.name}>
                    <dt>{f.label}</dt>
                    <dd>
                      {f.name.startsWith('ssn')
                        ? '••••'
                        : f.type === 'checkbox'
                          ? 'Yes'
                          : answers[f.name]}
                    </dd>
                  </div>
                ))}
            </dl>
            {s.name === 'trusted' && !answers.addContact && <p>Skipped</p>}
          </section>
        ))}
        <div className="topline">
          <button onClick={requestProof}>Reject proof of address</button>
          <button
            className="primary"
            disabled={!!pending.length}
            onClick={() => {
              dialog.current?.close()
              finish(true)
              document.getElementById('brokerage')?.scrollIntoView()
            }}
          >
            Finish simulation
          </button>
        </div>
      </dialog>
    </>
  )
}
export function Brokerage() {
  const [version, setVersion] = useState(0)
  return <Application key={version} reset={() => setVersion((x) => x + 1)} />
}
