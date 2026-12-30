import { recordLabel, personKeys, recordKeys } from '../../core/catalog'
import React, { useState } from 'react'
import { Check, Copy, Heart, ListPlus, Palette, RefreshCw, Settings2, Star, Trash2 } from 'lucide-react'
import { GroupLink, Groups } from './groups'
import { CustomFields } from './custom-fields'
import { LaunchPreference } from './launch'
import { kinds, places, yearsOld, type Person, type Preferences, type State } from '../../core/model'
import { finances } from '../../core/context'
import { SiteControls } from './options'
import { AppearancePicker, type Appearance } from './appearance'
import type { Send } from './main'

export function Identity({ person: p, email = false }: { person: Person; email?: boolean }) {
  return (
    <>
      <span className="initials" aria-hidden="true">
        {p.first[0]}
        {p.last[0]}
      </span>
      <span className="identity">
        <strong title={p.name}>{p.name}</strong>
        <small>{email ? p.email : yearsOld(p.birth) + ' years · ' + p.city + ', ' + p.state}</small>
      </span>
    </>
  )
}

export function Saved({
  state,
  send,
  back,
  replaceManual,
}: {
  state: State
  send: Send
  back: () => void
  replaceManual: boolean
}) {
  if (!state.saved.length)
    return (
      <div className="empty">
        <Star size={26} />
        <h2>No saved people yet</h2>
        <p>Click the star beside a person to reuse their profile on other forms.</p>
        <button className="secondary" onClick={back}>
          Back to form
        </button>
      </div>
    )
  return (
    <div className="people">
      {state.autoRefill && state.result.forms.length > 0 && (
        <p>
          Switching people refills this form and {replaceManual ? 'replaces' : 'keeps'} your manual
          edits. Locked fields stay unchanged.
        </p>
      )}
      {state.saved.map((s) => (
        <div className="saved" key={s.id}>
          <button
            className="who"
            onClick={async () => {
              if (await send({ action: 'load', id: s.id })) back()
            }}
          >
            <Identity person={s} email />
            {s.id === state.profile.id && (
              <span className="active-person">
                <Check size={15} />
                Active
              </span>
            )}
          </button>
          <button
            className="icon remove"
            title="Remove favorite"
            aria-label={'Remove ' + s.name + ' from saved people'}
            onClick={() => send({ action: 'delete', id: s.id })}
          >
            <Trash2 size={16} />
          </button>
        </div>
      ))}
    </div>
  )
}

export function PreferencesForm({
  state,
  send,
  back,
  replaceManual,
  appearance,
  setAppearance,
}: {
  state: State
  send: Send
  back: () => void
  replaceManual: boolean
  appearance: Appearance
  setAppearance: (appearance: Appearance) => void
}) {
  const [section, showSection] = useState('general')
  const [clearing, ask] = useState(false)
  const [prefs, set] = useState(state.prefs)
  const phoneLabels: Record<string, string> = {
    auto: 'Automatic',
    masked: '(555) 555-0100',
    international: '+15555550100',
  }
  const select = (name: keyof Preferences, title: string, options: string[], blank?: string) => (
    <label>
      {title}
      <select
        value={prefs[name]}
        onChange={(e) => set({ ...prefs, [name]: name === 'size' ? +e.target.value : e.target.value })}
      >
        {blank && <option value="">{blank}</option>}
        {options.map((o) => (
          <option key={o} value={o}>
            {name === 'phone' ? phoneLabels[o] : o}
          </option>
        ))}
      </select>
    </label>
  )
  return (
    <div className="preferences">
      <div className="filters" role="group" aria-label="Preference sections">
        <button aria-pressed={section === 'general'} onClick={() => showSection('general')}>
          <Settings2 size={16} />
          General
        </button>
        <button aria-pressed={section === 'custom'} onClick={() => showSection('custom')}>
          <ListPlus size={16} />
          Custom fields
        </button>
        <button aria-pressed={section === 'appearance'} onClick={() => showSection('appearance')}>
          <Palette size={16} />
          Appearance
        </button>
      </div>
      {section === 'groups' ? (
        <Groups state={state} send={send} back={() => showSection('general')} />
      ) : section === 'custom' ? (
        <CustomFields state={state} send={send} />
      ) : section === 'appearance' ? (
        <AppearancePicker {...{ state, appearance }} change={setAppearance} />
      ) : (
        <form
          className="prefs scroll"
          onSubmit={async (e) => {
            e.preventDefault()
            if (await send({ action: 'settings', prefs })) back()
          }}
        >
          <LaunchPreference />
          <GroupLink state={state} open={() => showSection('groups')} />
          <h2>New people</h2>
          <div className="pair">
            {select('gender', 'Gender', ['Female', 'Male'], 'Any')}
            {select('age', 'Age', ['18–24', '25–54', '55–64', '65–85', 'Turns 18', 'Turns 21'])}
          </div>
          <label>
            US location
            <select value={prefs.state} onChange={(e) => set({ ...prefs, state: e.target.value })}>
              <option value="">Any location</option>
              {places.map(([city, abbr]) => (
                <option key={abbr} value={abbr}>
                  {city}, {abbr}
                </option>
              ))}
            </select>
          </label>
          <label>
            Test email domain
            <input
              value={prefs.domain}
              required
              pattern="([A-Za-z0-9\-]+\.)+[A-Za-z]{2,}"
              title="Use a domain such as example.com"
              onChange={(e) => set({ ...prefs, domain: e.target.value.trim() })}
            />
          </label>
          <div className="pair">
            {select('phone', 'Phone format', ['auto', 'masked', 'international'])}
            {select('size', 'Avatar size (px)', ['256', '512', '1024'])}
          </div>
          {state.autoRefill && replaceManual && (
            <p>Saving also replaces unlocked manual values in this form.</p>
          )}
          <button className="primary">
            {state.autoRefill && state.result.forms.length
              ? 'Save & refill with new person'
              : 'Save & generate new person'}
          </button>
          <h2>This website</h2>
          <p>{state.origin}</p>
          <div className="line rules">
            <span>
              {state.ruleCount} saved field {state.ruleCount === 1 ? 'rule' : 'rules'}
            </span>
            <button
              type="button"
              disabled={!state.ruleCount}
              onClick={() => (state.group ? ask(true) : send({ action: 'clearRules' }))}
            >
              Clear rules
            </button>
          </div>
          {state.group && clearing && (
            <div className="custom-delete line">
              <p>Clear shared mappings for {state.group.name} and private mappings here?</p>
              <button type="button" onClick={() => ask(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="warn"
                onClick={async () => {
                  if (await send({ action: 'clearRules' })) ask(false)
                }}
              >
                Clear
              </button>
            </div>
          )}
          <SiteControls state={state} send={send} />
          <a
            className="sponsor"
            target="_blank"
            rel="noopener noreferrer"
            href="https://github.com/sponsors/b4rb13"
          >
            <Heart size={15} />
            Sponsor Fablefill on GitHub
          </a>
        </form>
      )}
    </div>
  )
}
export function Profile({ state, send }: { state: State; send: Send }) {
  const [copied, setCopied] = useState('')
  const [failed, setFailed] = useState(false)
  const p = { ...state.profile, ...finances(state.profile) }
  const [full, viewFull] = useState(false)
  const record = Object.fromEntries(personKeys.map((k) => [k, state.record[k]]))
  async function copy(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(label)
      setFailed(false)
      setTimeout(() => setCopied((current) => (current === label ? '' : current)), 1200)
    } catch {
      setFailed(true)
    }
  }
  const first = [
    'first',
    'middle',
    'last',
    'name',
    'birth',
    'gender',
    'email',
    'phone',
    'username',
    'password',
    'street',
    'unit',
    'city',
    'state',
    'zip',
  ]
  const basic = [
    ...first,
    ...Object.keys(p).filter((k) => !first.includes(k) && !['id', 'stateName'].includes(k)),
  ]
  const rows = full
    ? recordKeys.map((key) => ({ key, label: recordLabel(key), value: String(state.record[key]) }))
    : basic.map((key) => ({
        key,
        label: kinds[key as keyof typeof kinds],
        value: String(p[key as keyof typeof p]),
      }))
  return (
    <div className="details">
      <div className="person">
        <Identity person={p} />
        <button className="secondary" onClick={() => send({ action: 'email' })}>
          <RefreshCw size={14} />
          New email
        </button>
      </div>
      <div className="filters">
        <button aria-pressed={!full} onClick={() => viewFull(false)}>
          Basic
        </button>
        <button aria-pressed={full} onClick={() => viewFull(true)}>
          Extended
        </button>
        <span className="copy-status" role="status">
          {copied && 'Copied'}
        </span>
      </div>
      {failed && <p role="alert">Couldn’t copy. Check clipboard access and try again.</p>}
      <div key={String(full)} className="scroll">
        {rows.map(({ key, label, value }) => (
          <button className="value" key={key} title={'Copy ' + label} onClick={() => copy(key, value)}>
            <small>{label}</small>
            <span>{value}</span>
            {copied === key ? <Check size={15} /> : <Copy size={15} />}
          </button>
        ))}
      </div>
      <footer className="exports">
        <button className="secondary" onClick={() => copy('JSON', JSON.stringify(p, null, 2))}>
          <Copy size={15} />
          {copied === 'JSON' ? 'Copied' : 'Copy profile as JSON'}
        </button>
        <button className="secondary" onClick={() => copy('record', JSON.stringify(record, null, 2))}>
          <Copy size={15} />
          {copied === 'record' ? 'Copied' : 'Copy 112-field JSON'}
        </button>
      </footer>
    </div>
  )
}
