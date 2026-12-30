import React, { useState } from 'react'
import { Check, CircleAlert, Lock, LockOpen, RefreshCw, Search, ShieldCheck, X } from 'lucide-react'
import { typeName, type Field, type State } from '../../core/model'
import { TypePicker } from './type-picker'
import { inPanel } from './launch'
import { off, SiteControls } from './options'
import type { Send } from './main'

export function FieldRow({ field: f, state, send }: { field: Field; state: State; send: Send }) {
  const disabled = off(f, state)
  const unavailable = !!disabled || f.kind === 'skip' || f.locked
  const label = f.label || typeName(f.kind, state.customFields)
  const status = f.locked
    ? 'Locked'
    : f.error ||
      (f.repair && 'New type ready') ||
      (f.generated
        ? 'Generated'
        : disabled ||
          (f.keep
            ? 'Manual or prefilled'
            : f.kind === 'skip'
              ? 'Choose a type'
              : f.custom
                ? 'Saved rule'
                : 'Empty'))
  const LockIcon = f.locked ? Lock : LockOpen
  const lockLabel = (f.locked ? 'Unlock ' : 'Lock ') + label
  return (
    <div className="field" data-locked={f.locked}>
      <button
        className="locate"
        title={'Go to ' + label}
        onClick={async () => {
          if ((await send({ action: 'locate', field: f.id })) && !inPanel) window.close()
        }}
      >
        <span>{label}</span>
        <small
          className={f.locked ? 'accent' : f.error ? 'warn' : f.generated && !f.repair ? 'success' : ''}
        >
          {!f.locked &&
            (f.error ? (
              <CircleAlert size={12} />
            ) : f.protected ? (
              <ShieldCheck size={12} />
            ) : f.generated && !f.repair ? (
              <Check size={12} />
            ) : null)}
          {f.group && f.group + ' · '}
          {status}
          {f.locked && f.error && ' · Check value'}
        </small>
      </button>
      <TypePicker field={f} state={state} send={send} />
      <button
        className="fill-one"
        title={(f.filled ? 'Replace ' : 'Fill ') + label}
        aria-label={(f.filled ? 'Replace ' : 'Fill ') + label + ' only'}
        disabled={unavailable}
        onClick={() => send({ action: 'one', field: f.id })}
      >
        {f.filled ? 'Replace' : 'Fill'}
      </button>
      <button
        className="icon lock"
        title={lockLabel}
        aria-label={'Lock ' + (f.group ? f.group + ' ' : '') + label}
        aria-pressed={f.locked}
        onClick={() => send({ action: 'toggleLock', field: f.id })}
      >
        <LockIcon size={16} />
      </button>
    </div>
  )
}

type Filter = 'all' | 'review' | 'locked'
export function FieldList({ fields, state, send }: { fields: Field[]; state: State; send: Send }) {
  const [query, search] = useState('')
  const [searching, showSearch] = useState(false)
  const [filter, selectFilter] = useState<Filter>('all')
  const review = fields.filter((f) => !f.locked && (!f.filled || f.error || f.repair))
  const locked = fields.filter((f) => f.locked)
  const lists = { all: fields, review, locked }
  const matches = lists[filter].filter((f) =>
    [f.label, f.group, typeName(f.kind, state.customFields)]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  )
  const tab = (key: Filter, name: string) => (
    <button data-filter={key} aria-pressed={filter === key} onClick={() => selectFilter(key)}>
      {name} <span>{lists[key].length}</span>
    </button>
  )
  function closeSearch() {
    search('')
    showSearch(false)
  }
  return (
    <>
      <div className="filters">
        {tab('all', 'All fields')}
        {tab('review', 'To do')}
        {tab('locked', 'Locked')}
        <div className="tools">
          <button
            className="icon"
            title="Find a field"
            aria-expanded={searching}
            onClick={() => (searching ? closeSearch() : showSearch(true))}
          >
            <Search size={17} />
          </button>
          <button className="icon" title="Scan again" onClick={() => send({ action: 'scan' })}>
            <RefreshCw size={16} />
          </button>
        </div>
      </div>
      {searching && (
        <div className="search">
          <Search size={16} />
          <input
            type="search"
            autoFocus
            aria-label="Filter fields"
            placeholder="Search by field, group or type"
            value={query}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault()
                closeSearch()
              }
            }}
            onChange={(e) => search(e.target.value)}
          />
          <button className="icon" title="Close search" onClick={closeSearch}>
            <X size={16} />
          </button>
        </div>
      )}
      <div className="scroll rows" key={filter + query}>
        {!searching && filter !== 'locked' && <SiteControls {...{ fields, state, send }} />}
        {matches.map((f) => (
          <FieldRow key={f.id} field={f} state={state} send={send} />
        ))}
        {matches.length > 0 && filter === 'locked' && !searching && (
          <p className="lock-help">
            You can still edit these fields on the page. If a choice reveals more fields, lock that
            choice too.
          </p>
        )}
        {!matches.length && (
          <div className="empty" role="status">
            {query ? (
              <>
                <Search size={22} />
                <h2>No matches</h2>
                <p>Try another field name or type.</p>
              </>
            ) : filter === 'locked' ? (
              <>
                <LockOpen size={22} />
                <h2>No locked fields</h2>
                <p>
                  Click the open lock beside a field to keep it unchanged, even when replacing manual
                  values.
                </p>
              </>
            ) : (
              <>
                <Check size={22} />
                <h2>All unlocked fields filled</h2>
                <p>Check the page for any remaining steps.</p>
              </>
            )}
            <button
              className="secondary"
              onClick={() => {
                closeSearch()
                selectFilter('all')
              }}
            >
              Show all fields
            </button>
          </div>
        )}
      </div>
    </>
  )
}
