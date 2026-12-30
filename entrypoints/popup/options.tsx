import React from 'react'
import { ChevronDown, SlidersHorizontal } from 'lucide-react'
import {
  isTestAnswer,
  loopback,
  sandboxKinds,
  ssnKinds,
  type Field,
  type SiteOptions,
  type State,
} from '../../core/model'
import type { Send } from './main'

export function off(f: Field, state: State) {
  if (f.profileSample && !state.profileSamples) return 'Profile samples off'
  if (f.protected) return 'Protected'
  if (isTestAnswer(f) && state.answer === 'Manual') return 'Manual'
  if (f.file && !state.files) return 'Files off'
  if (ssnKinds.includes(f.kind) && !state.ssn) return 'Test SSNs off'
  if (sandboxKinds.includes(f.kind) && !state.sandbox) return 'Sandbox off'
}

export function SiteControls({ state, send, fields }: { state: State; send: Send; fields?: Field[] }) {
  const set = (options: Partial<SiteOptions>) => send({ action: 'site', options })
  const files = !fields || fields.some((f) => f.file)
  const ssn = !fields || fields.some((f) => ssnKinds.includes(f.kind))
  const zeroOnly = fields?.some((f) => f.zeroOnlySsn)
  const stripe = !fields || fields.some((f) => sandboxKinds.includes(f.kind))
  const samples = fields?.filter((f) => f.profileSample).length ?? 0
  const brokerage = fields?.some((f) => f.profileSample && isTestAnswer(f))
  const answers = fields?.some((f) => isTestAnswer(f) && (!f.profileSample || state.profileSamples))
  if (!files && !ssn && !stripe && !answers && !samples) return null
  const summary = [
    brokerage && !state.profileSamples && 'Samples off',
    !brokerage &&
      samples > 0 &&
      (state.profileSamples ? 'Samples on' : samples === 1 ? '1 sample off' : samples + ' samples off'),
    files && (state.files ? 'Files on' : 'Files off'),
    ssn &&
      (state.ssn ? (zeroOnly || state.ssnFixture === 'zeros' ? 'SSN zeros' : 'SSN 999') : 'SSNs off'),
    stripe && (state.sandbox ? 'Cards on' : 'Cards off'),
    answers && (state.answer === 'Manual' ? 'Manual answers' : state.answer + ' + confirm'),
  ]
    .filter(Boolean)
    .join(' · ')
  const toggle = (key: 'files' | 'sandbox' | 'ssn' | 'profileSamples', name: string) => (
    <label className="toggle">
      <input
        type="checkbox"
        data-option={key}
        aria-describedby={key === 'profileSamples' ? 'profile-samples-help' : undefined}
        checked={state[key]}
        onChange={() => set({ [key]: !state[key] })}
      />
      {name}
    </label>
  )
  const controls = (
    <div className="site">
      {(!fields || samples > 0) && (
        <div className="profile-samples">
          {toggle('profileSamples', 'Profile samples')}
          <p id="profile-samples-help">
            {brokerage
              ? 'Use test answers to add a trusted contact, fill disclosures and check both confirmations.'
              : fields
                ? 'Fill mock IDs, health history and account details on marked test forms.'
                : 'Fill sample profiles, trusted contacts and brokerage test answers on marked forms.'}
          </p>
        </div>
      )}
      {files && toggle('files', 'Attach sample files')}
      {ssn && (
        <div className="line">
          {toggle('ssn', 'Test SSNs')}
          {state.ssn && zeroOnly && <small>This form requires zeros</small>}
          {state.ssn && !zeroOnly && (
            <label className="fixture">
              Test ID
              <select
                aria-label="Test ID"
                value={state.ssnFixture}
                onChange={(e) => set({ ssnFixture: e.target.value as SiteOptions['ssnFixture'] })}
              >
                <option value="zeros">Zeros only</option>
                <option value="reserved">999-12-3456</option>
              </select>
            </label>
          )}
        </div>
      )}
      {stripe && toggle('sandbox', 'Stripe sandbox cards')}
      {answers && (
        <label className="answer">
          Test answers
          <select
            aria-label="Test answers"
            value={state.answer}
            onChange={(e) => set({ answer: e.target.value as SiteOptions['answer'] })}
          >
            <option value="No">No + confirm</option>
            <option value="Yes">Yes + confirm</option>
            <option value="Manual">Manual</option>
          </select>
        </label>
      )}
      <p>Saved for this site.{files ? ' Pages may upload files immediately.' : ''}</p>
    </div>
  )
  if (!fields) return controls
  return (
    <details className="site-options" open={(samples > 0 && !loopback(state.origin)) || undefined}>
      <summary title="Test options for this site">
        <SlidersHorizontal size={15} />
        Test options
        <span title={summary}>{summary}</span>
        <ChevronDown size={15} />
      </summary>
      {controls}
    </details>
  )
}
