import * as Popover from '@radix-ui/react-popover'
import { Check, ChevronDown, Plus, Search, Undo2 } from 'lucide-react'
import React, { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { typeName, type Field, type Kind, type State } from '../../core/model'
import { shareable } from '../../core/groups'
import { CustomEditor } from './custom-fields'
import type { Send } from './main'
import { findTypes } from './type-search'

type Props = { field: Field; state: State; send: Send }

export function TypePicker({ field, state, send }: Props) {
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const fixed =
    field.protected ||
    field.profileSample ||
    field.locked ||
    field.kind === 'choice' ||
    field.kind === 'check'
  const name = typeName(field.kind, state.customFields)
  const label = field.label || name
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        ref={trigger}
        className="picker"
        disabled={fixed}
        data-custom={field.custom}
        aria-label={'Type for ' + label + ' · ' + name}
        title={
          fixed
            ? name
            : name +
              (field.custom
                ? ' · Saved for ' +
                  (state.group && shareable(field.kind, state.customFields)
                    ? state.group.name
                    : 'this site')
                : ' · Change type')
        }
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            setOpen(true)
          }
        }}
      >
        <span>{name}</span>
        {!fixed && <ChevronDown size={14} />}
      </Popover.Trigger>
      {open && (
        <Popover.Portal container={trigger.current?.closest('.popup')}>
          <Popover.Content
            className="type-menu"
            aria-label={'Choose a type for ' + label}
            sideOffset={5}
            align="end"
            collisionPadding={8}
          >
            <TypeSearch
              {...{ field, state, send }}
              close={() => setOpen(false)}
              create={() => {
                setOpen(false)
                setCreating(true)
              }}
            />
          </Popover.Content>
        </Popover.Portal>
      )}
      {creating && (
        <CustomEditor
          state={state}
          send={send}
          target={field}
          close={() => {
            setCreating(false)
            trigger.current?.focus()
          }}
        />
      )}
    </Popover.Root>
  )
}

// Only the open picker renders its catalog, even on the 203-field profile.
function TypeSearch({
  field,
  state,
  send,
  close,
  create,
}: Props & { close: () => void; create: () => void }) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const list = useRef<HTMLDivElement>(null)
  const id = useId()
  const matches = useMemo(
    () => findTypes(field, query, state.customFields),
    [field, query, state.customFields],
  )
  const selected = matches[active]

  useLayoutEffect(() => {
    const el = list.current
    if (!el) return
    if (active === 0) el.scrollTop = 0
    else el.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [active, query])

  function choose(kind?: Kind) {
    close()
    if (kind !== field.kind) void send({ action: 'map', key: field.key, kind })
  }
  function navigate(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return
    const n = matches.length
    if (event.key === 'Enter') {
      event.preventDefault()
      if (selected) choose(selected.kind)
    } else if (n && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault()
      setActive((active + (event.key === 'ArrowDown' ? 1 : -1) + n) % n)
    }
  }
  return (
    <>
      {state.group && (
        <small className="mapping-scope">
          Built-in and global types save to <strong>{state.group.name}</strong>
        </small>
      )}
      <div className="type-query">
        <Search size={16} />
        <input
          type="text"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          aria-label="Search field types"
          aria-autocomplete="list"
          aria-expanded="true"
          aria-controls={id}
          aria-activedescendant={selected ? id + '-' + selected.kind : undefined}
          placeholder="Search types or keywords…"
          maxLength={80}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(0)
          }}
          onKeyDown={navigate}
        />
      </div>
      <div ref={list} className="scroll type-results" role="listbox" id={id} aria-label="Field types">
        {matches.map(({ kind, name, section }, i) => (
          <div
            key={kind}
            id={id + '-' + kind}
            role="option"
            aria-selected={kind === field.kind}
            data-kind={kind}
            data-active={active === i}
            onMouseDown={(e) => e.preventDefault()}
            onPointerMove={() => setActive(i)}
            onClick={() => choose(kind)}
          >
            <span>{name}</span>
            {kind === field.kind && <Check size={14} />}
            <small>{section}</small>
          </div>
        ))}
      </div>
      {!matches.length && <p className="type-empty">No matching types. Try a shorter keyword.</p>}
      <div className="type-meta">
        <small role="status">
          {matches.length} {matches.length === 1 ? 'type' : 'types'}
        </small>
        {field.custom && (
          <button onClick={() => choose()} title="Forget rule">
            <Undo2 size={13} />
            Reset to detected type
          </button>
        )}
        {field.allowCustom ? (
          <button onClick={create}>
            <Plus size={14} />
            New type
          </button>
        ) : (
          !field.custom && !state.group && <small>Selections save for this site</small>
        )}
      </div>
    </>
  )
}
