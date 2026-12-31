import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowUpRight,
  ChevronDown,
  Chrome,
  Download,
  Github,
  Heart,
  Lock,
  LockOpen,
  RotateCcw,
  Shuffle,
  Undo2,
  WandSparkles,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react'
import mark from '../../public/mark.svg'
import './style.css'
declare const __VERSION__: string
const version = __VERSION__
const repo = 'https://github.com/b4rb13/fablefill'
const store = 'https://chromewebstore.google.com/detail/fablefill/nlonocgfcfkadnmbcbalabbbpjhmjjna'
const sponsors = 'https://github.com/sponsors/b4rb13'
const exercises = [
  ['Account signup', 'signup', 'Check matching passwords and undo a fill.'],
  ['Custom fields', 'custom', 'Pair a fixed tenant ID with a generated invitation code.'],
  [
    'Brokerage onboarding',
    'brokerage',
    'Add a trusted contact and try all 61 checks with disclosure follow-ups.',
  ],
  [
    'Full profile',
    'profile',
    'Try Profile samples on up to 203 fields, then export the test person as JSON.',
  ],
]
const samples = [
  ['Maya', 'Chen', 'maya.chen@example.com', '(415) 555-0137', 'San Francisco, CA'],
  ['Noah', 'Rivera', 'noah.rivera@example.com', '(512) 555-0142', 'Austin, TX'],
  ['Avery', 'Brooks', 'avery.brooks@example.com', '(206) 555-0188', 'Seattle, WA'],
  ['Sam', 'Patel', 'sam.patel@example.com', '(617) 555-0198', 'Boston, MA'],
  ['Zoe', 'Davis', 'zoe.davis@example.com', '(312) 555-0174', 'Chicago, IL'],
]
const labels = ['First name', 'Last name', 'Email address', 'Phone', 'Location']
const initial = { index: 0, values: samples[0], manual: [] as number[] }
function Demo() {
  const [current, show] = useState(initial)
  const [prior, remember] = useState<typeof initial>()
  const { manual } = current
  const [locked, lock] = useState<number[]>([])
  const [message, announce] = useState('Lock a field, then try a new person.')
  const [round, refresh] = useState(0)
  function set(next: typeof initial, notice: string) {
    remember(current)
    show({
      ...next,
      values: next.values.map((v, i) => (locked.includes(i) ? current.values[i] : v)),
      manual: labels.flatMap((_, i) =>
        (locked.includes(i) ? manual : next.manual).includes(i) ? [i] : [],
      ),
    })
    announce(notice)
    refresh((n) => n + 1)
  }
  const held = locked.length
  const preserved = new Set([...manual, ...locked]).size
  const empty = current.index === -1
  const sample = samples[current.index] ?? samples[0]
  function fill() {
    const index = (current.index + 1) % samples.length
    const values = samples[index].map((v, i) => (manual.includes(i) ? current.values[i] : v))
    const name = samples[index].slice(0, 2).join(' ')
    set(
      { index, values, manual },
      name +
        ' · ' +
        (preserved
          ? 'Kept ' + preserved + ' field' + (preserved === 1 ? '' : 's') + '.'
          : 'Filled all five fields.'),
    )
  }
  return (
    <section className="demo" id="demo" aria-label="Interactive sample form">
      <div className="paper">
        <div className="paper-head">
          <div className="initials">{empty ? '' : sample[0][0] + sample[1][0]}</div>
          <div>
            <h2>Sample signup</h2>
            <small aria-live="polite">{message}</small>
          </div>
          <button
            className="icon"
            title="Clear unlocked fields"
            aria-label="Clear unlocked fields"
            disabled={
              !current.values.some((value, i) => !locked.includes(i) && (value || manual.includes(i)))
            }
            onClick={() => {
              set(
                { index: -1, values: labels.map(() => ''), manual: [] },
                'Ready to fill. Locked fields stay put.',
              )
            }}
          >
            <RotateCcw />
          </button>
        </div>
        <form autoComplete="off" onSubmit={(e) => e.preventDefault()}>
          {labels.map((label, i) => {
            const fixed = locked.includes(i),
              Icon = fixed ? Lock : LockOpen
            return (
              <div className="sample-field" key={label} data-held={fixed}>
                <label htmlFor={'sample-' + i}>{label}</label>
                <div className="control">
                  <input
                    id={'sample-' + i}
                    key={fixed ? 'held' : round}
                    placeholder={label}
                    autoComplete="off"
                    readOnly={fixed}
                    value={current.values[i]}
                    onChange={(event) => {
                      const values = [...current.values]
                      values[i] = event.target.value
                      show({ ...current, values, manual: manual.includes(i) ? manual : [...manual, i] })
                      announce('Manual edits stay until you clear the form.')
                    }}
                  />
                  <button
                    type="button"
                    className="icon"
                    title={(fixed ? 'Unlock ' : 'Lock ') + label}
                    aria-label={'Lock ' + label}
                    aria-pressed={fixed}
                    onClick={() => {
                      lock(fixed ? locked.filter((v) => v !== i) : [...locked, i])
                      announce(label + (fixed ? ' unlocked.' : ' locked.'))
                    }}
                  >
                    <Icon />
                  </button>
                </div>
              </div>
            )
          })}
        </form>
        <div className="demo-actions">
          <button className="btn ink" disabled={preserved === 5} onClick={fill}>
            {empty ? <WandSparkles /> : <Shuffle />}
            {empty ? 'Fill sample form' : 'Try a new person'}
          </button>
          <button
            className="btn outline"
            disabled={!prior || held === 5}
            onClick={() => {
              if (prior) {
                set(prior, 'Restored unlocked fields.')
                remember(undefined)
              }
            }}
          >
            <Undo2 /> Undo
          </button>
        </div>
      </div>
    </section>
  )
}

function Brand() {
  return (
    <a href="/" className="brand">
      <img src={mark} alt="" width="33" height="33" />
      Fablefill
    </a>
  )
}
function Sponsor() {
  return (
    <a className="sponsor" href={sponsors}>
      <Heart />
      Sponsor
    </a>
  )
}
function StoreLink() {
  return (
    <a href={store} className="btn blue">
      <Chrome />
      Add to Chrome
    </a>
  )
}
function Landing() {
  return (
    <>
      <header className="wrap">
        <Brand />
        <nav aria-label="Main">
          <a href="#install">Install</a>
          <a href="#playground">Playground</a>
          <a className="github" aria-label="GitHub" href={repo}>
            <Github />
            <span>GitHub</span>
          </a>
          <Sponsor />
        </nav>
      </header>
      <main>
        <div className="hero wrap">
          <div className="promise">
            <h1>
              Test forms.
              <br />
              <span>Skip the typing.</span>
            </h1>
            <p>
              Fill a form with one consistent test person. Lock the fields you want to keep, then try
              someone new without leaving Chrome.
            </p>
            <div className="actions">
              <StoreLink />
              <a href="/playground/" className="plain">
                Open playground <ArrowUpRight />
              </a>
            </div>
            <div className="note">
              <ShieldCheck />
              Free and open source. Runs locally in Chrome.
            </div>
          </div>
          <Demo />
        </div>
        <section className="install" id="install">
          <div className="wrap split">
            <div>
              <h2>
                Get it running
                <br /> in Chrome.
              </h2>
              <p>
                Install Fablefill from the Chrome Web Store in Chrome 116 or newer. Chrome keeps it up to
                date automatically.
              </p>
              <StoreLink />
            </div>
            <div>
              <ol>
                <li>
                  <h3>Pin Fablefill</h3>
                  <p>Open Chrome’s Extensions menu and click the pin next to Fablefill.</p>
                </li>
                <li>
                  <h3>Fill your first form</h3>
                  <p>
                    Open the <a href="/playground/#signup">signup form</a>, click Fablefill and choose{' '}
                    <strong>Fill empty fields</strong>. All six checks should turn green.
                  </p>
                </li>
              </ol>
              <details>
                <summary>
                  Install manually from the v{version} ZIP
                  <ChevronDown />
                </summary>
                <p>
                  <a href={'/fablefill-' + version + '.zip'} download>
                    <Download /> Download v{version} ZIP
                  </a>{' '}
                  and extract it into a folder you’ll keep. Open <code>chrome://extensions</code>, enable{' '}
                  <strong>Developer mode</strong> and choose <strong>Load unpacked</strong>. Select the
                  folder containing <code>manifest.json</code>.
                </p>
                <div className="release-links">
                  <a className="source" href={repo + '/releases/tag/v' + version}>
                    Release notes <ArrowUpRight />
                  </a>
                  <a className="source" href={repo + '/tree/v' + version}>
                    Source code <ArrowUpRight />
                  </a>
                </div>
              </details>
            </div>
          </div>
        </section>
        <section id="playground" className="wrap split">
          <div>
            <h2>Try a real form.</h2>
            <p>
              The playground checks your inputs as you go. Test a fresh signup or work through a
              multi-step application with the side panel open.
            </p>
            <a href="/playground/" className="plain">
              All 12 practice forms <ArrowUpRight />
            </a>
          </div>
          <div className="examples">
            {exercises.map(([title, hash, caption]) => (
              <a href={'/playground/#' + hash} key={hash}>
                <div>
                  <h3>{title}</h3>
                  <p>{caption}</p>
                </div>
                <ChevronRight />
              </a>
            ))}
          </div>
        </section>
        <section className="guide">
          <div className="wrap split">
            <div>
              <h2>Make it yours.</h2>
              <p>Keep your setup across test runs, individual forms and environments.</p>
            </div>
            <div>
              {[
                [
                  'How do I fill the brokerage application?',
                  'In Fablefill 1.1.1 or later, open Test options and turn on Profile samples, Attach sample files and Test SSNs. Choose No + confirm and fill for 51 checks, including a trusted contact and both test confirmations. For all 61 checks, start fresh, select Send mail to a different address and choose Yes + confirm. Choose Manual to answer the questions yourself.',
                ],
                [
                  'How do I fill all 203 profile fields?',
                  'Open Full profile and check Include related profiles. In Fablefill 1.1, open Test options, enable Profile samples and Test SSNs, then choose Fill empty fields. In 1.0, fill first and choose Add test values on the page.',
                ],
                [
                  'How do I share a mapping with staging?',
                  'Open Preferences → General → Website groups. Create a group on your configured site and add the exact development and staging URLs. The group shares built-in and global mappings. Local fields and test switches stay separate.',
                ],
                [
                  'Can I generate my own test IDs?',
                  'Choose New type from the field picker and enter a fixed value or a pattern like QA-######. The same test person and pattern produce the same ID for confirmation fields. Check Make global to reuse the type across sites.',
                ],
                [
                  'How do I keep the form visible?',
                  'In Preferences → General, select Side panel. If Chrome asks you to connect a different tab, click Fablefill in the toolbar on that tab.',
                ],
                [
                  'What happens to my data?',
                  'Profiles, rules and preferences stay in your browser. Fablefill writes values to the site you choose. Sites can autosave or upload files as soon as a field changes, so use test environments and synthetic data only.',
                ],
              ].map(([q, a]) => (
                <details key={q}>
                  <summary>
                    {q}
                    <ChevronDown />
                  </summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>
      <footer className="wrap">
        <div>
          <Brand />
          <p>
            Made by <a href="https://b4rb13.space">b4rb13.space</a>
          </p>
        </div>
        <nav aria-label="Footer">
          <a href="/privacy">Privacy</a>
          <a href={repo + '/issues'}>Support</a>
          <a href={repo}>GitHub</a>
          <Sponsor />
        </nav>
      </footer>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<Landing />)
