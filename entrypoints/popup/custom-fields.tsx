import React, { useLayoutEffect, useRef, useState } from 'react'
import { Braces, Globe, Plus, Trash2 } from 'lucide-react'
import { customValue, fieldError, type CustomField } from '../../core/custom'
import type { Field, State } from '../../core/model'
import type { Send } from './main'

type Props = { state: State; send: Send }

export function CustomEditor({
  state,
  send,
  initial,
  target,
  close,
}: Props & {
  initial?: CustomField
  target?: Field
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [field, set] = useState<CustomField>(
    () =>
      initial ?? {
        id: `custom.${crypto.randomUUID()}`,
        name: target?.label.slice(0, 48) ?? '',
        mode: 'fixed',
        value: '',
      },
  )
  const [failed, setFailed] = useState(false)
  const preview = customValue(field, state.profile.uuid)
  const pattern = field.mode === 'pattern'
  const error = fieldError(field, state.customFields)
  useLayoutEffect(() => {
    const element = dialog.current!
    element.showModal()
    const input = element.querySelector('input')!
    input.select()
    return () => element.close()
  }, [])

  function dismiss() {
    // The picker stays inert until the native modal releases focus.
    dialog.current?.close()
    close()
  }

  return (
    <dialog className="custom-editor" ref={dialog} onCancel={dismiss} aria-labelledby="editor-heading">
      <form
        className="prefs"
        autoComplete="off"
        onSubmit={async (e) => {
          e.preventDefault()
          if (error) return
          if (
            await send({
              action: 'saveCustom',
              origin: state.origin,
              field,
              previous: initial,
              key: target?.key,
            })
          )
            dismiss()
          else setFailed(true)
        }}
      >
        <div>
          <h2 id="editor-heading">{initial ? 'Edit custom field' : 'New custom field'}</h2>
          <p>
            {field.global ? 'Available on all sites in this browser.' : 'Only on ' + state.origin + '.'}{' '}
            Use test data only.
          </p>
        </div>
        <label>
          Field name
          <input
            name="field-name"
            required
            maxLength={48}
            placeholder="Tenant ID"
            value={field.name}
            onChange={(e) => set({ ...field, name: e.target.value })}
          />
        </label>
        <div role="group" aria-label="Value type" className="custom-modes">
          <button type="button" aria-pressed={!pattern} onClick={() => set({ ...field, mode: 'fixed' })}>
            Fixed value
          </button>
          <button
            type="button"
            aria-pressed={pattern}
            onClick={() => set({ ...field, mode: 'pattern' })}
          >
            Pattern
          </button>
        </div>
        <label>
          {pattern ? 'Pattern' : 'Value for everyone'}
          <input
            name="field-value"
            spellCheck={false}
            required
            maxLength={256}
            placeholder={pattern ? 'QA-######' : 'tenant-042'}
            value={field.value}
            onChange={(e) => set({ ...field, value: e.target.value })}
          />
        </label>
        {pattern && (
          <>
            <p className="syntax">
              <code>#</code> digit <code>?</code> A–Z <code>*</code> letter or digit <code>\</code>{' '}
              literal next character
            </p>
            <div className="custom-preview">
              <small>Preview for {state.profile.name}</small>
              <output>{preview || '—'}</output>
            </div>
          </>
        )}
        <div className="field-scope">
          <label>
            <input
              type="checkbox"
              checked={!!field.global}
              onChange={(e) => set({ ...field, global: e.target.checked })}
            />
            Make global
          </label>
          <small>
            {field.global
              ? state.group
                ? 'Mappings shared with ' + state.group.name
                : 'Choose where to use it on each site.'
              : initial?.global
                ? 'Saving removes mappings on all other sites.'
                : 'Reuse this field across sites.'}
          </small>
        </div>
        {field.name && field.value && error && (
          <p role="alert" className="warn">
            {error}
          </p>
        )}
        {failed && (
          <p role="alert" className="warn">
            Couldn’t save. Reopen Fablefill on this site and try again.
          </p>
        )}
        <div className="pair">
          <button type="button" className="secondary" onClick={dismiss}>
            Cancel
          </button>
          <button className="primary" disabled={!!error}>
            {target ? 'Save & select' : initial ? 'Save changes' : 'Save field'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

export function CustomFields({ state, send }: Props) {
  const [editing, edit] = useState<CustomField | 'new'>()
  const [pending, confirm] = useState<CustomField['id']>()
  const { customFields, origin } = state
  return (
    <div className="custom-library scroll">
      <div className="line">
        <div>
          <h2>Custom fields</h2>
          <p>{origin}</p>
        </div>
        <button
          className="primary"
          onClick={() => {
            confirm(undefined)
            edit('new')
          }}
        >
          <Plus size={15} />
          New field
        </button>
      </div>
      {!customFields.length ? (
        <div className="empty">
          <Braces size={24} />
          <h2>Reuse your own test data</h2>
          <p>
            Save a fixed tenant ID or a pattern like <code>QA-######</code> that generates a code for
            each person.
          </p>
        </div>
      ) : (
        customFields.map((f) => (
          <div key={f.id} className="custom-item" data-global={!!f.global}>
            <div className="line">
              <div>
                <strong>{f.name}</strong>
                {f.global && (
                  <span className="global-tag">
                    <Globe size={12} />
                    Global
                  </span>
                )}
                <small>
                  {f.mode === 'pattern' ? 'Pattern' : 'Fixed'} · <code>{f.value}</code>
                </small>
              </div>
              <button
                className="secondary"
                aria-label={'Edit ' + f.name}
                onClick={() => {
                  confirm(undefined)
                  edit(f)
                }}
              >
                Edit
              </button>
              <button className="icon" aria-label={'Delete ' + f.name} onClick={() => confirm(f.id)}>
                <Trash2 size={16} />
              </button>
            </div>
            {pending === f.id && (
              <div className="line custom-delete">
                <p>
                  {f.global
                    ? 'Delete this field and its mappings on every site?'
                    : 'Delete this field and its saved mappings?'}
                </p>
                <button onClick={() => confirm(undefined)}>Cancel</button>
                <button
                  className="warn"
                  onClick={async () => {
                    if (await send({ action: 'deleteCustom', previous: f, origin })) confirm(undefined)
                  }}
                >
                  Delete
                </button>
              </div>
            )}
          </div>
        ))
      )}
      <p className="custom-help">
        Global types appear everywhere. Mappings stay on this site unless it belongs to a website group.
      </p>
      {editing && (
        <CustomEditor
          state={state}
          send={send}
          initial={editing === 'new' ? undefined : editing}
          close={() => edit(undefined)}
        />
      )}
    </div>
  )
}
