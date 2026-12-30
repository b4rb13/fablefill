import React, { useState } from 'react'
import { ArrowLeft, Plus, X, Network, ChevronRight } from 'lucide-react'
import { siteOrigin, groupIssue, type SiteGroup } from '../../core/groups'
import type { State } from '../../core/model'
import type { Send } from './main'

export function GroupLink({ state, open }: { state: State; open: () => void }) {
  return (
    <button type="button" className="group-link" onClick={open}>
      <Network size={17} />
      <span>
        Website groups
        <small>
          {state.group
            ? 'Sharing mappings with ' + state.group.name
            : 'Reuse mappings across environments'}
        </small>
      </span>
      <ChevronRight size={16} />
    </button>
  )
}

export function Groups({ state, send, back }: { state: State; send: Send; back: () => void }) {
  const [editor, edit] = useState<SiteGroup | 'new'>()
  const { group, siteGroups, origin } = state
  if (editor)
    return (
      <GroupForm
        {...{ state, send }}
        initial={editor === 'new' ? undefined : editor}
        back={() => edit(undefined)}
      />
    )
  return (
    <div className="groups scroll">
      <button className="accent return" onClick={back}>
        <ArrowLeft size={14} />
        General
      </button>
      <h2>Website groups</h2>
      <p>
        Share built-in and global field mappings across the same app. Local custom fields and test
        options stay on their site.
      </p>
      <div className="site-current">
        <strong>{origin}</strong>
        <small>{group ? 'Member of ' + group.name : 'Using standalone mappings'}</small>
      </div>
      {!group && (
        <button className="primary new-group" onClick={() => edit('new')}>
          <Plus size={16} />
          New group
        </button>
      )}
      {siteGroups.map((g) => (
        <div className="group-entry" key={g.id}>
          <div className="line">
            <strong>{g.name}</strong>
            <button className="secondary" onClick={() => edit(g)}>
              Edit
            </button>
          </div>
          {g.sites.map((s) => (
            <small key={s} className={s === origin ? 'accent' : ''}>
              {s}
            </small>
          ))}
          {!group && (
            <button
              className="accent join"
              onClick={() =>
                send({
                  action: 'saveGroup',
                  origin,
                  previous: g,
                  group: { ...g, sites: [...g.sites, origin] },
                })
              }
            >
              Join with this site
            </button>
          )}
        </div>
      ))}
      <p>Joining pauses a site’s built-in and global mappings. Removing it restores them.</p>
    </div>
  )
}

function GroupForm({
  state,
  send,
  initial,
  back,
}: {
  state: State
  send: Send
  initial?: SiteGroup
  back: () => void
}) {
  const { origin, siteGroups } = state
  const [draft, set] = useState<SiteGroup>(
    () => initial ?? { id: crypto.randomUUID(), name: '', sites: [origin] },
  )
  const [url, input] = useState('')
  const [confirm, ask] = useState(false)
  const member = siteOrigin(url)
  const proposed = member ? { ...draft, sites: [...draft.sites, member] } : draft
  const conflict =
    member &&
    (draft.sites.includes(member)
      ? 'This site is already listed.'
      : siteGroups.some((g) => g.id !== draft.id && g.sites.includes(member))
        ? 'This site belongs to another group.'
        : '')
  const addError = url.trim() && (!member ? 'Enter an HTTP or HTTPS site without a wildcard.' : conflict)
  const issue = groupIssue(proposed, siteGroups)
  async function save(remove = false) {
    if (
      await send({
        action: remove ? 'deleteGroup' : 'saveGroup',
        origin,
        group: draft,
        previous: initial,
      })
    )
      back()
  }
  return (
    <form
      className="prefs groups scroll"
      onSubmit={(e) => {
        e.preventDefault()
        if (url.trim()) {
          if (member && !addError) {
            set(proposed)
            input('')
          }
        } else if (!issue) void save()
      }}
    >
      <h2>{initial ? 'Edit group' : 'New website group'}</h2>
      <label>
        Group name
        <input
          autoFocus
          required
          maxLength={48}
          name="groupName"
          placeholder="My app"
          value={draft.name}
          onChange={(e) => set({ ...draft, name: e.target.value })}
        />
      </label>
      <div className="members">
        {draft.sites.map((s) => (
          <div key={s} className="line">
            <span>{s}</span>
            {(initial || s !== origin) && (
              <button
                type="button"
                className="icon"
                title={'Remove ' + s}
                onClick={() => set({ ...draft, sites: draft.sites.filter((v) => v !== s) })}
              >
                <X size={15} />
              </button>
            )}
          </div>
        ))}
      </div>
      <label>
        Another website
        <div className="line">
          <input
            name="siteUrl"
            placeholder="https://dev.example.com"
            spellCheck={false}
            value={url}
            onChange={(e) => input(e.target.value)}
          />
          <button
            type="button"
            disabled={!member || !!addError}
            className="secondary add-site"
            onClick={() => {
              set(proposed)
              input('')
            }}
          >
            Add
          </button>
        </div>
      </label>
      <p className={addError ? 'warn' : ''}>
        {addError || (member ? 'Will add ' + member : 'Each site includes its protocol, host and port.')}
      </p>
      {issue && draft.name.trim() && (
        <p role="alert" className="warn">
          {issue}
        </p>
      )}
      <p>
        {initial
          ? 'Removing a site restores its standalone mappings.'
          : 'Start with this site’s built-in and global mappings. Other sites will use them when you open Fablefill.'}
      </p>
      <div className="pair">
        <button className="secondary" type="button" onClick={back}>
          Cancel
        </button>
        <button className="primary" disabled={!!issue || !!url.trim()}>
          {initial ? 'Save changes' : 'Create group'}
        </button>
      </div>
      {initial &&
        (confirm ? (
          <div className="custom-delete line">
            <p>Delete the shared mappings and restore standalone mappings on all member sites?</p>
            <button type="button" onClick={() => ask(false)}>
              Cancel
            </button>
            <button type="button" className="warn" onClick={() => save(true)}>
              Delete
            </button>
          </div>
        ) : (
          <button className="warn" type="button" onClick={() => ask(true)}>
            Delete group
          </button>
        ))}
    </form>
  )
}
