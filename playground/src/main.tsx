import { ProfileForm } from './profile/Profile'
import { version as releaseVersion } from '../../package.json'
import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  Circle,
  CircleAlert,
  Eye,
  EyeOff,
  FileText,
  Keyboard,
  RotateCcw,
  ShieldCheck,
  Upload,
  X,
  ArrowRight,
  MousePointerClick,
  Info,
} from 'lucide-react'
import mark from '../../public/mark.svg'
import { loopback, places } from '../../core/model'
import { examples, steps, type Input, type Example } from './examples'
import '../../core/font.css'
import './style.css'
import { Brokerage } from './brokerage/Brokerage'
import { Widgets } from './Widgets'

type Values = Record<string, string>
type TestFile = { error: string; preview?: string }
const key = 'fablefill-flow'
const fromStep = () => JSON.parse(sessionStorage.getItem(key) ?? '{}') as Values
function validate(input: Input, values: Values, files: Record<string, TestFile>, flow: boolean) {
  const { name } = input
  const value = values[name] || ''
  if (!value.trim()) return 'This field is required.'
  if (input.type === 'file') return files[name]?.error ?? 'Checking file…'
  const native = document.createElement('input')
  native.type = input.type || 'text'
  if (input.pattern) native.pattern = input.pattern
  if (input.min) native.min = input.min
  if (input.max) native.max = input.max
  if (input.step) native.step = input.step
  native.value = value
  if (
    !native.value ||
    !native.validity.valid ||
    value.length < (input.minLength || 0) ||
    value.length > (input.maxLength || Infinity)
  )
    return input.error || 'Check the required format.'
  const place = places.find((p) => p[2] === values.state)
  if (name === 'confirmPassword' && value !== values.password) return 'Passwords must match.'
  if (name === 'confirmInvitation' && value !== values.invitation) return 'Invitation codes must match.'
  if (name === 'backupPhone' && value !== values.mobile?.replace(/\D/g, ''))
    return 'Use the same number as above.'
  if (name === 'country' && value !== 'United States') return 'Choose United States.'
  if (name === 'city' && place && place[0].toLowerCase() !== value.toLowerCase())
    return 'City must match the selected state.'
  if (name === 'zip' && place && place[3] !== value) return 'ZIP must match the selected location.'
  if (name === 'monthlyIncome' && +value !== Math.round(+values.salary / 12))
    return 'Use annual salary divided by 12, rounded to the nearest dollar.'
  if (
    name === 'expiry' &&
    new Date(2000 + Number(value.slice(-2)), Number(value.slice(0, 2)), 1) <= new Date()
  )
    return 'Use a future expiry.'
  if (input.initial && input.initial !== value) return 'Leave the existing value unchanged.'
  if (flow && ['email', 'fullName'].includes(name) && fromStep()[name] !== value)
    return 'Use the same person as step one.'
  return ''
}
async function inspect(file: File, image: boolean): Promise<TestFile> {
  if (!image) {
    const valid =
      file.size <= 2 * 1024 * 1024 &&
      file.name.toLowerCase().endsWith('.pdf') &&
      (await file.slice(0, 5).text()) === '%PDF-'
    return { error: valid ? '' : 'Choose a PDF under 2 MB.' }
  }
  if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 1024 * 1024)
    return { error: 'Choose a PNG or JPEG under 1 MB.' }
  try {
    const bitmap = await createImageBitmap(file)
    const valid = bitmap.width === bitmap.height && bitmap.width >= 256 && bitmap.width <= 1024
    bitmap.close()
    if (!valid) return { error: 'Use a square image between 256 and 1024 pixels.' }
    const reader = new FileReader()
    const preview = await new Promise<string>((resolve, reject) => {
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = reject
      reader.readAsDataURL(file)
    })
    return { error: '', preview }
  } catch {
    return { error: 'Could not read this image.' }
  }
}
function TestForm({ example, step }: { example: Example; step: number }) {
  const flow = example.slug === 'onboarding'
  const inputs = flow ? steps[step] : example.inputs
  const initial = Object.fromEntries(inputs.map((f) => [f.name, f.initial || '']))
  const [values, set] = useState<Values>(initial),
    [files, saveFiles] = useState<Record<string, TestFile>>({})
  const [touched, touch] = useState<Values>({}),
    [revealed, reveal] = useState<Values>({})
  const [version, reset] = useState(0),
    [done, finish] = useState(false),
    [submitted, submit] = useState(false)
  const errors = Object.fromEntries(
    inputs.map((f) => [f.name, validate(f, values, files, flow && step === 2)]),
  )
  const valid = inputs.filter((f) => !errors[f.name]).length
  const complete = valid === inputs.length
  const update = (name: string, value: string) => {
    set((previous) => ({ ...previous, [name]: value }))
    finish(false)
  }
  function restart() {
    set(initial)
    touch({})
    reveal({})
    finish(false)
    submit(false)
    saveFiles({})
    reset((v) => v + 1)
  }
  const action = flow && step < 2 ? 'Continue' : 'Validate form'
  return (
    <>
      <section className="card sheet">
        <div className="topline">
          <h2>{example.title}</h2>
          <button type="button" className="reset" onClick={restart}>
            <RotateCcw size={15} />
            Reset
          </button>
        </div>
        <p className="desc">{example.desc}</p>
        {flow && (
          <div className="steps">
            {['Personal', 'Address', 'Work'].map((text, i) => (
              <span className={step >= i ? 'current' : ''} key={i}>
                {i + 1}. {text}
              </span>
            ))}
          </div>
        )}
        <form
          key={version}
          aria-label={example.title}
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            submit(true)
            if (!complete) {
              const first = inputs.find((f) => errors[f.name])!
              e.currentTarget.querySelector<HTMLElement>('[name="' + first.name + '"]')?.focus()
              return
            }
            if (flow && step < 2) {
              if (!step)
                sessionStorage.setItem(
                  key,
                  JSON.stringify({
                    email: values.email,
                    fullName: values.firstName + ' ' + values.lastName,
                  }),
                )
              location.assign('?step=' + (step + 2) + '#onboarding')
            } else finish(true)
          }}
        >
          <div className="grid">
            {inputs.map((f) => {
              const n = f.name,
                id = 'control-' + n
              const error = touched[n] || submitted || (f.type === 'file' && values[n]) ? errors[n] : ''
              const extra = {
                name: n,
                id,
                required: true,
                'aria-invalid': !!error,
                'aria-describedby': error || f.hint ? id + '-help' : undefined,
                onBlur: () => touch((old) => ({ ...old, [n]: 'yes' })),
              }
              const field = {
                ...extra,
                autoComplete: f.auto || 'off',
                value: values[n] || '',
                placeholder: f.placeholder,
                onChange: (
                  e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
                ) => update(n, e.target.value),
              }
              return (
                <div key={n} className={'control' + (f.half ? ' half' : '')}>
                  {f.type === 'radio' ? (
                    <fieldset>
                      <legend>{f.label}</legend>
                      <div className="radios">
                        {f.options?.map((option) => (
                          <label key={option}>
                            <input
                              type="radio"
                              {...extra}
                              id={id + option}
                              value={option}
                              checked={values[n] === option}
                              onChange={() => update(n, option)}
                              onInput={(e) => {
                                if (!e.currentTarget.checked) update(n, '')
                              }}
                            />
                            {option}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  ) : f.type === 'checkbox' ? (
                    <label className="check">
                      <input
                        type="checkbox"
                        {...extra}
                        checked={!!values[n]}
                        onChange={(e) => update(n, e.target.checked ? 'yes' : '')}
                      />
                      {f.label}
                    </label>
                  ) : (
                    <>
                      <label htmlFor={id}>{f.label}</label>
                      {f.type === 'select' ? (
                        <select {...field}>
                          <option value="">Choose a value</option>
                          {f.options?.map((o) => (
                            <option key={o}>{o}</option>
                          ))}
                        </select>
                      ) : f.type === 'textarea' ? (
                        <textarea {...field} minLength={f.minLength} maxLength={f.maxLength} rows={3} />
                      ) : f.type === 'file' ? (
                        <div className={'file' + (error ? ' bad' : '')}>
                          {files[n]?.preview ? (
                            <img src={files[n].preview} alt="Preview" />
                          ) : values[n] ? (
                            <FileText size={24} />
                          ) : (
                            <Upload size={22} />
                          )}
                          <span>{values[n] || 'Choose a file'}</span>
                          <input
                            {...extra}
                            type="file"
                            accept={f.accept}
                            onChange={async (e) => {
                              const target = e.currentTarget,
                                file = target.files?.[0]
                              update(n, file?.name || '')
                              saveFiles((old) => ({ ...old, [n]: { error: 'Checking file…' } }))
                              if (!file) return
                              const result = await inspect(file, n === 'avatar')
                              if (target.isConnected && target.files?.[0] === file)
                                saveFiles((old) => ({ ...old, [n]: result }))
                            }}
                          />
                        </div>
                      ) : (
                        <div className="wrap">
                          <input
                            {...field}
                            type={revealed[n] ? 'text' : f.type || 'text'}
                            min={f.min}
                            max={f.max}
                            step={f.step}
                            minLength={f.minLength}
                            maxLength={f.maxLength}
                            pattern={f.pattern}
                          />
                          {f.type === 'password' && (
                            <button
                              type="button"
                              className="eye"
                              aria-label={(revealed[n] ? 'Hide ' : 'Show ') + f.label}
                              onClick={() => reveal({ ...revealed, [n]: revealed[n] ? '' : 'yes' })}
                            >
                              {revealed[n] ? <EyeOff size={17} /> : <Eye size={17} />}
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  )}
                  {(error || f.hint) && (
                    <small id={id + '-help'} className={error ? 'error' : ''}>
                      {error || f.hint}
                    </small>
                  )}
                </div>
              )
            })}
          </div>
          <div className="submit">
            <div role="status">
              {done ? (
                <span className="ok">
                  <CheckCircle2 size={17} />
                  All checks passed
                </span>
              ) : submitted && !complete ? (
                <span className="error">{inputs.length - valid} to fix</span>
              ) : flow && step > 0 ? (
                <a href={import.meta.env.BASE_URL + '#onboarding'}>Start over</a>
              ) : (
                <span>
                  <ShieldCheck size={16} />
                  Local only
                </span>
              )}
            </div>
            <button className="primary">
              {action}
              {flow && step < 2 ? <ArrowRight size={16} /> : <Check size={17} />}
            </button>
          </div>
        </form>
      </section>
      <aside className="inspector">
        <section className="card rules">
          <div className="topline">
            <h3>Validation</h3>
            <div className={complete ? 'count complete' : 'count'} aria-live="polite">
              {valid} / {inputs.length}
            </div>
          </div>
          <div className="progress" aria-hidden>
            {inputs.map((f, i) => (
              <i key={f.name} className={i < valid ? 'passed' : ''} />
            ))}
          </div>
          <ul>
            {inputs.map((f) => {
              const error = errors[f.name]
              const invalid = error && (values[f.name] || submitted)
              return (
                <li key={f.name} className={!error ? 'ok' : invalid ? 'error' : ''}>
                  {!error ? (
                    <CheckCircle2 size={17} />
                  ) : invalid ? (
                    <CircleAlert size={17} />
                  ) : (
                    <Circle size={16} />
                  )}
                  <span className="visually-hidden">
                    {!error ? 'Passed' : invalid ? 'Failed' : 'Pending'}{' '}
                  </span>
                  {f.rule}
                </li>
              )
            })}
          </ul>
        </section>
        <div className="tip">
          <div>
            {example.tip ? <Info size={17} /> : <MousePointerClick size={18} />}{' '}
            {example.tip ? 'Testing tip' : 'Quick fill'}
          </div>
          <p>
            {example.tip ||
              'Click the Fablefill extension and choose Fill empty fields, or use the shortcut.'}
          </p>
          {!example.tip && <Shortcut />}
        </div>
      </aside>
    </>
  )
}
function Shortcut() {
  return (
    <div className="keys">
      {(navigator.platform.includes('Mac') ? ['⌥', '⇧', 'F'] : ['Alt', 'Shift', 'F']).map((k) => (
        <kbd key={k}>{k}</kbd>
      ))}
    </div>
  )
}
function current() {
  return examples.find((e) => e.slug === location.hash.slice(1)) || examples[0]
}
function App() {
  const [menu, setMenu] = useState(false)
  const [example, pick] = useState(current)
  const dialog = useRef<HTMLDialogElement>(null)
  const step =
    example.slug === 'onboarding'
      ? Math.max(0, [1, 2, 3].indexOf(Number(new URLSearchParams(location.search).get('step'))))
      : 0
  useEffect(() => {
    const change = () => pick(current())
    addEventListener('hashchange', change)
    return () => removeEventListener('hashchange', change)
  }, [])
  return (
    <>
      <header>
        <div className="container">
          <div className="brand">
            <img src={mark} alt="" />
            Fablefill
          </div>
          <span className="version">v{releaseVersion.split('.').slice(0, 2).join('.')}</span>
          {import.meta.env.BASE_URL !== '/' && (
            <a href="/#install" className="install-link">
              Get Fablefill
            </a>
          )}
          <button className="guide" onClick={() => dialog.current?.showModal()}>
            <BookOpen size={17} />
            Setup guide
          </button>
        </div>
      </header>
      <main className="container">
        <div className="intro">
          <h1>Form playground</h1>
          <p>Test Fablefill on real inputs and see validation results as you go.</p>
        </div>
        <div className="layout">
          <nav aria-label="Test forms" className={menu ? 'expanded' : ''}>
            <button className="switcher" aria-expanded={menu} onClick={() => setMenu(!menu)}>
              <example.icon size={18} /> {example.name} <ChevronDown size={18} />
            </button>
            <h3>Test forms</h3>
            {examples.map((item) => (
              <a
                key={item.slug}
                onClick={() => setMenu(false)}
                href={import.meta.env.BASE_URL + '#' + item.slug}
                aria-current={example === item ? 'page' : undefined}
              >
                <item.icon size={18} />
                {item.name}
                {item === example && <ChevronRight size={15} />}
              </a>
            ))}
          </nav>
          {example.slug === 'widgets' ? (
            <Widgets />
          ) : example.slug === 'profile' ? (
            <ProfileForm />
          ) : example.slug === 'brokerage' ? (
            <Brokerage />
          ) : (
            <TestForm key={example.slug + step} example={example} step={step} />
          )}
        </div>
      </main>
      <dialog ref={dialog} aria-labelledby="guideTitle">
        <div className="topline">
          <h2 id="guideTitle">Set up Fablefill</h2>
          <button aria-label="Close" onClick={() => dialog.current?.close()}>
            <X size={20} />
          </button>
        </div>
        <ol>
          <li>
            Open <code>chrome://extensions</code> in Chrome and switch on <strong>Developer mode</strong>
            .
          </li>
          <li>
            Click <strong>Load unpacked</strong> and select the extracted folder containing{' '}
            <code>manifest.json</code>. For a local build, use <code>dist/chrome-mv3</code>.
          </li>
          <li>Pin Fablefill from the extensions menu. Return here and click the blue F icon.</li>
          <li>
            {example.slug === 'widgets' ? (
              <>
                Open <strong>Test options</strong>, enable <strong>Test SSNs</strong>, choose{' '}
                <strong>999-12-3456</strong> and fill each step. Use <strong>Continue</strong> to advance
                manually.
              </>
            ) : example.slug === 'brokerage' ? (
              <>
                Open <strong>Test options</strong>, enable <strong>Test SSNs</strong> and{' '}
                <strong>Attach sample files</strong>.{' '}
                {loopback(location.origin)
                  ? 'Choose test answers.'
                  : 'Answer disclosures and confirmations manually.'}{' '}
                Click <strong>Fill empty fields</strong> and <strong>Review application</strong>.
              </>
            ) : (
              <>
                Click <strong>Fill empty fields</strong>, review the checks and click{' '}
                <strong>Validate form</strong>.
              </>
            )}{' '}
            Nothing is sent to a server.
          </li>
        </ol>
        <p>
          <Keyboard size={18} />
          Fill <Shortcut /> Undo <kbd>Alt / ⌥ + Shift + U</kbd>
        </p>
        <p>
          Change shortcuts at <code>chrome://extensions/shortcuts</code>. Use only synthetic data here.
        </p>
      </dialog>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
