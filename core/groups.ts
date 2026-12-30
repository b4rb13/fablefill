import { isCustomKind, type CustomField } from './custom'
import { loopback, type Command, type Kind, type Rules } from './model'

export type SiteGroup = { id: string; name: string; sites: string[] }
export const groupKey = (id: string) => 'rules:group:' + id

// Paths, query strings and credentials should never be stored as group members.
export function siteOrigin(input: string) {
  const text = input.trim()
  if (!text || /[\\*\s]/.test(text)) return
  const scheme = /^[a-z]+:\/\//i.test(text)
  try {
    const url = new URL(scheme ? text : 'https://' + text)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return
    if (!scheme && loopback(url.origin)) return new URL('http://' + text).origin
    return url.origin
  } catch {
    return
  }
}

export function groupIssue(group: SiteGroup, groups: SiteGroup[]) {
  const others = groups.filter((g) => g.id !== group.id)
  if (!group.name.trim() || group.name.length > 48) return 'Enter a group name up to 48 characters.'
  if (others.some((g) => g.name.toLowerCase() === group.name.trim().toLowerCase()))
    return 'Choose a different group name.'
  if (!group.sites.length) return 'Add at least one site.'
  for (const site of group.sites) {
    if (siteOrigin(site) !== site) return 'Use an exact HTTP or HTTPS site.'
    const conflict = others.find((g) => g.sites.includes(site))
    if (conflict) return site + ' already belongs to ' + conflict.name + '.'
  }
}

export const shareable = (kind: Kind, fields: CustomField[]) =>
  !isCustomKind(kind) || fields.some((f) => f.id === kind && f.global)
export const privateRules = (rules: Rules, fields: CustomField[]) =>
  Object.fromEntries(Object.entries(rules).filter(([, kind]) => !shareable(kind, fields)))

export async function editGroups(
  cmd: Extract<Command, { action: 'saveGroup' | 'deleteGroup' }>,
  groups: SiteGroup[],
  origin: string,
  local: Rules,
  fields: CustomField[],
) {
  const current = groups.find((g) => g.id === cmd.group.id)
  if (cmd.origin !== origin || JSON.stringify(current) !== JSON.stringify(cmd.previous))
    throw new Error('The site or group changed. Reopen the group to refresh.')
  if (cmd.action === 'deleteGroup') {
    const siteGroups = groups.filter((g) => g.id !== cmd.group.id)
    await chrome.storage.local.set({ siteGroups, [groupKey(cmd.group.id)]: {} })
    return siteGroups
  }
  const group = { ...cmd.group, name: cmd.group.name.trim(), sites: [...new Set(cmd.group.sites)] }
  const issue = groupIssue(group, groups)
  if (issue) throw new Error(issue)
  const siteGroups = current ? groups.map((g) => (g.id === group.id ? group : g)) : [...groups, group]
  const changes: Record<string, SiteGroup[] | Rules> = { siteGroups }
  if (!current && group.sites.includes(origin))
    changes[groupKey(group.id)] = Object.fromEntries(
      Object.entries(local).filter(([, kind]) => shareable(kind, fields)),
    )
  await chrome.storage.local.set(changes)
  return siteGroups
}

// A site's standalone mappings stay in storage during membership. Only its
// private custom types can override the group's map.
export async function mapRule(
  origin: string,
  group: SiteGroup | undefined,
  local: Rules,
  shared: Rules,
  fields: CustomField[],
  key: string,
  kind?: Kind,
) {
  if (kind && isCustomKind(kind) && !fields.some((f) => f.id === kind))
    throw new Error('This field type is unavailable here. Scan again.')
  const changes: Record<string, Rules> = {}
  const privateOverride = local[key] && !shareable(local[key], fields)
  if (!group || (kind && !shareable(kind, fields)) || (!kind && privateOverride)) {
    if (kind) local[key] = kind
    else delete local[key]
    changes['rules:' + origin] = local
  } else {
    if (privateOverride) {
      delete local[key]
      changes['rules:' + origin] = local
    }
    if (kind) shared[key] = kind
    else delete shared[key]
    changes[groupKey(group.id)] = shared
  }
  await chrome.storage.local.set(changes)
}
