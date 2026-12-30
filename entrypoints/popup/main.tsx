import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  CircleAlert,
  FileSearch,
  Lock,
  RefreshCw,
  Repeat2,
  Settings2,
  Shuffle,
  Star,
  Undo2,
  UsersRound,
  WandSparkles,
} from 'lucide-react'
import { typeName, type Command, type State, type PanelTarget } from '../../core/model'
import { inPanel, LaunchPreference } from './launch'
import { PanelHost, usePanelRefresh } from './panel'
import { off } from './options'
import { Identity, PreferencesForm, Profile, Saved } from './people'
import { FieldList } from './fields'
import { loadAppearance, type Appearance } from './appearance'
import '../../core/font.css'
import './style.css'
import './appearance.css'
import './panel.css'

type View = 'fill' | 'saved' | 'profile' | 'preferences'
const titles = { saved: 'Saved people', profile: 'Profile details', preferences: 'Preferences' }
export type Send = (command: Command) => Promise<boolean>

function Popup({
  appearance,
  setAppearance,
  panel,
}: {
  appearance: Appearance
  setAppearance: (value: Appearance) => void
  panel?: PanelTarget
}) {
  const [state, set] = useState<State>()
  const [error, fail] = useState('')
  const [busy, pending] = useState<Command['action']>()
  const sending = useRef(false)
  const sequence = useRef(0)
  const [view, show] = useState<View>('fill')
  const [selected, select] = useState<number>()
  const [reportedForm, report] = useState<number>()
  const [mapped, setMapped] = useState<number>()
  const form = state?.result.forms.find((f) => f.id === selected) ?? state?.result.forms[0]
  // The overwrite option belongs only to this form in this workspace.
  const [overwriteTarget, setOverwriteTarget] = useState<number>()
  const replaceManual = !!form && overwriteTarget === form.id
  const send = async (cmd: Command, quiet = false) => {
    if (sending.current) return false
    // A background rescan must never swallow a click or undo a newer update.
    const request = ++sequence.current
    if (!quiet) {
      sending.current = true
      pending(cmd.action)
    }
    try {
      const data = await chrome.runtime.sendMessage({
        ...cmd,
        form: form?.id,
        replaceManual,
        panel: panel && { ...panel, documentId: state?.documentId, origin: state?.origin },
      })
      if (request !== sequence.current) return false
      if (data.error) throw new Error(data.error)
      if (cmd.action === 'map' || (cmd.action === 'saveCustom' && cmd.key)) {
        const matches = form?.fields.filter((f) => f.key === cmd.key && f.filled)
        setMapped(matches?.length === 1 ? matches[0].id : undefined)
      } else if (quiet && state) {
        if (JSON.stringify(data.result.forms) === JSON.stringify(state.result.forms)) {
          data.result.message = state.result.message
          data.result.issues = state.result.issues
        }
      } else if (cmd.action === 'scan' && state) {
        data.result.message = 'Rescanned this page'
      } else if (
        [
          'fill',
          'refill',
          'one',
          'undo',
          'clearRules',
          'deleteCustom',
          'new',
          'load',
          'settings',
        ].includes(cmd.action) ||
        (cmd.action === 'toggleLock' && cmd.field === mapped)
      ) {
        setMapped(undefined)
      }
      report(form?.id)
      set(data)
      fail('')
      return true
    } catch (e) {
      if (request === sequence.current) fail((e as Error).message)
      return false
    } finally {
      if (!quiet) {
        sending.current = false
        pending(undefined)
      }
    }
  }
  useEffect(() => {
    void send({ action: 'scan' })
  }, [])
  usePanelRefresh(panel, state?.documentId, state?.origin, sending, () => {
    void send({ action: 'scan' }, true)
  })
  const back = () => show('fill')
  const p = state?.profile
  const starred = state?.saved.some((s) => s.id === p?.id)
  const fields = form?.fields ?? []
  const eligible = fields.filter((f) => state && !f.locked && f.kind !== 'skip' && !off(f, state))
  const available = eligible.filter(
    (f) => !f.filled && !(f.profileSample && f.kind === 'check' && f.keep),
  )
  const fixes = eligible.filter((f) => f.repair)
  const replace = eligible.find((f) => f.id === mapped && f.filled)
  const action = replace
    ? 'Apply ' + typeName(replace.kind, state!.customFields)
    : fixes.length
      ? (available.length ? 'Fill & fix' : 'Fix fields') + ' (' + (fixes.length + available.length) + ')'
      : 'Fill empty fields' + (available.length ? ' (' + available.length + ')' : '')
  const manualCount = eligible.filter((f) => f.keep).length
  const locked = fields.filter((f) => f.locked).length
  const canRefill = eligible.some((f) => replaceManual || !f.keep)
  const auto = state?.autoRefill && !!form
  const message = state?.result.message
  const issues = state?.result.issues
  const writing =
    busy &&
    (['fill', 'one', 'refill', 'undo'].includes(busy) ||
      (auto && ['settings', 'load', 'new'].includes(busy)))

  return (
    <div
      className="popup"
      aria-busy={!!busy}
      data-writing={!!writing}
      data-theme={appearance.theme}
      data-style={appearance.style}
    >
      <header>
        {view === 'fill' ? (
          <>
            <div className="brand">
              <img src="/mark.svg" alt="" />
              Fablefill
            </div>
            <span className="origin" title={state?.origin}>
              {state && new URL(state.origin).host}
            </span>
            <button
              className="icon"
              title="Saved people"
              disabled={!state}
              onClick={() => show('saved')}
            >
              <UsersRound size={18} />
            </button>
            <button
              className="icon"
              title="Preferences"
              disabled={!state}
              onClick={() => show('preferences')}
            >
              <Settings2 size={18} />
            </button>
          </>
        ) : (
          <>
            <button className="icon" title="Back" onClick={back}>
              <ArrowLeft size={18} />
            </button>
            <h1>{titles[view]}</h1>
          </>
        )}
      </header>
      {error && panel && !state ? (
        <main className="subpage disconnected">
          <h2>Connect this tab</h2>
          <p>Open a web form and click Fablefill in the Chrome toolbar to give access to this tab.</p>
          <LaunchPreference />
        </main>
      ) : (
        error && (
          <div className="notice warn" role="alert">
            <CircleAlert size={16} />
            {error}
          </div>
        )
      )}
      {!state && !error && (
        <div className="loading" role="status">
          Reading this page…
        </div>
      )}
      {state && p && view !== 'fill' && (
        <main className="subpage">
          {view === 'preferences' && (
            <PreferencesForm {...{ state, send, back, replaceManual, appearance, setAppearance }} />
          )}
          {view === 'profile' && <Profile {...{ state, send }} />}
          {view === 'saved' && <Saved {...{ state, send, back, replaceManual }} />}
        </main>
      )}
      {state && p && view === 'fill' && (
        <>
          <div className="person">
            <button className="who" title="Profile details" onClick={() => show('profile')}>
              <Identity person={p} />
              <ChevronRight size={15} />
            </button>
            <button
              title={starred ? 'Unsave person' : 'Save person'}
              className="icon star"
              aria-pressed={!!starred}
              onClick={() => send({ action: 'toggleStar' })}
            >
              <Star size={18} fill={starred ? 'currentColor' : 'none'} />
            </button>
            <button title="New person" className="secondary new" onClick={() => send({ action: 'new' })}>
              <Shuffle size={15} />
              {auto ? 'New & refill' : 'New person'}
            </button>
          </div>
          {state.result.forms.length > 1 && (
            <label className="target">
              Form
              <select
                aria-label="Target form"
                value={form?.id}
                onChange={(e) => {
                  setMapped(undefined)
                  setOverwriteTarget(undefined)
                  select(+e.target.value)
                }}
              >
                {state.result.forms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {form ? (
            <main key={form.id} className="workspace">
              <FieldList fields={fields} state={state} send={send} />
            </main>
          ) : (
            <main className="empty">
              <FileSearch size={26} />
              <h2>No supported fields</h2>
              <p>Open a form on this page, then scan again.</p>
            </main>
          )}
        </>
      )}
      {view === 'fill' && (state || error) && (
        <footer>
          {state && form ? (
            <>
              <div className="refillRow">
                <label title="Only for this form while Fablefill is open. Locked fields stay unchanged.">
                  <input
                    type="checkbox"
                    checked={replaceManual}
                    disabled={!!busy || (!eligible.length && !replaceManual)}
                    onChange={(e) => setOverwriteTarget(e.target.checked ? form.id : undefined)}
                  />
                  Replace manual values{manualCount > 0 && ' (' + manualCount + ')'}
                </label>
                <label className="autoRefill" title="Refill when switching people. Saved for this site.">
                  <input
                    type="checkbox"
                    checked={state.autoRefill}
                    disabled={!!busy}
                    onChange={(e) => send({ action: 'site', options: { autoRefill: e.target.checked } })}
                  />
                  Refill on person change
                </label>
              </div>
              <div className="actions">
                <button
                  className="primary"
                  disabled={!!busy || !(replace || available.length || fixes.length)}
                  title={action}
                  onClick={() =>
                    send(replace ? { action: 'one', field: replace.id } : { action: 'fill' })
                  }
                >
                  <WandSparkles size={17} />
                  <span>{busy === 'fill' ? 'Filling…' : action}</span>
                </button>
                <button
                  className="secondary refill"
                  disabled={!!busy || !canRefill}
                  title={
                    manualCount && !canRefill
                      ? 'Check Replace manual values to refill these fields'
                      : 'Refill with the current person'
                  }
                  onClick={() => send({ action: 'refill' })}
                >
                  <Repeat2 size={17} />
                  {busy === 'refill'
                    ? 'Refilling…'
                    : replaceManual
                      ? locked
                        ? 'Refill unlocked'
                        : 'Refill all'
                      : 'Refill form'}
                </button>
                <button
                  className="secondary undo"
                  title="Undo last fill"
                  disabled={!state.result.undo || !!busy}
                  onClick={() => send({ action: 'undo' })}
                >
                  <Undo2 size={18} />
                </button>
              </div>
              {writing ? (
                <small className="hint" role="status">
                  {busy === 'undo' ? 'Restoring fields…' : 'Updating the form…'}
                </small>
              ) : replace ? (
                <div className="replace" title={replace.label}>
                  Apply to <strong>{replace.label}</strong> only
                </div>
              ) : message && reportedForm === form.id ? (
                <div className="notice" role="status">
                  {issues?.length ? <CircleAlert className="warn" size={15} /> : <Check size={16} />}
                  <span>{message}</span>
                  {!!issues?.length && (
                    <details>
                      <summary>{issues.length} to review</summary>
                      <div className="issues">
                        {issues.map((s, i) => (
                          <small key={i}>{s}</small>
                        ))}
                      </div>
                    </details>
                  )}
                </div>
              ) : (
                <small className="hint">
                  {locked ? (
                    <>
                      <Lock size={12} />
                      {locked} locked until you reload this page
                    </>
                  ) : replaceManual ? (
                    'Refill replaces manual values on this form'
                  ) : (
                    'Refill keeps your edits and locked fields.'
                  )}
                </small>
              )}
            </>
          ) : (
            <button
              className="secondary scan"
              title="Scan again"
              disabled={!!busy}
              onClick={() => send({ action: 'scan' })}
            >
              <RefreshCw size={16} />
              Scan again
            </button>
          )}
        </footer>
      )}
    </div>
  )
}
function App({ initial }: { initial: Appearance }) {
  const [appearance, setAppearance] = useState(initial)
  useEffect(() => {
    if (!inPanel) return
    const changed = (changes: Record<string, chrome.storage.StorageChange>) => {
      if (changes.appearance) void loadAppearance().then(setAppearance)
    }
    chrome.storage.local.onChanged.addListener(changed)
    return () => chrome.storage.local.onChanged.removeListener(changed)
  }, [])
  const props = { appearance, setAppearance }
  return inPanel ? (
    <PanelHost>{(target) => <Popup panel={target} {...props} />}</PanelHost>
  ) : (
    <Popup {...props} />
  )
}
const root = createRoot(document.getElementById('root')!)
void loadAppearance().then((initial) => root.render(<App initial={initial} />))
