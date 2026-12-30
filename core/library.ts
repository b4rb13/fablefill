import { fieldError, type CustomField, type CustomKind } from './custom'
import type { Command, Rules } from './model'

export const globalFieldsKey = 'custom:global'

function without(rules: Rules, id: CustomKind) {
  return Object.fromEntries(Object.entries(rules).filter(([, kind]) => kind !== id))
}

export async function changeLibrary(
  cmd: Extract<Command, { action: 'saveCustom' | 'deleteCustom' }>,
  fields: CustomField[],
  rules: Rules,
  origin: string,
  sharedKey: string | undefined,
  shared: Rules,
) {
  if (cmd.origin !== origin) throw new Error('This site changed. Reopen Fablefill.')
  const customKey = 'custom:' + origin
  const ruleKey = 'rules:' + origin
  const next = cmd.action === 'saveCustom' ? { ...cmd.field, name: cmd.field.name.trim() } : undefined
  const id = cmd.action === 'saveCustom' ? cmd.field.id : cmd.previous.id
  const current = fields.find((f) => f.id === id)
  const previous = cmd.previous
  if (
    current?.id !== previous?.id ||
    current?.value !== previous?.value ||
    current?.name !== previous?.name ||
    current?.mode !== previous?.mode ||
    current?.global !== previous?.global
  )
    throw new Error('This field changed in another window. Scan again to refresh the list.')
  const changes: Record<string, CustomField[] | Rules> = {}
  if (next) {
    const error = fieldError(next, fields)
    if (error) throw new Error(error)
    fields = current ? fields.map((f) => (f.id === id ? next : f)) : [...fields, next]
    if (sharedKey && next.global && !current?.global) {
      for (const [key, kind] of Object.entries(rules)) if (kind === id) shared[key] = id
      if (cmd.action === 'saveCustom' && cmd.key) {
        shared[cmd.key] = id
        if (fields.some((f) => !f.global && f.id === rules[cmd.key!])) {
          delete rules[cmd.key]
          changes[ruleKey] = rules
        }
      }
      changes[sharedKey] = shared
    } else if (cmd.action === 'saveCustom' && cmd.key)
      changes[ruleKey] = rules = { ...rules, [cmd.key]: id }
  } else {
    fields = fields.filter((f) => f.id !== id)
    changes[ruleKey] = rules = without(rules, id)
  }
  if (current?.global || next?.global) changes[globalFieldsKey] = fields.filter((f) => f.global)
  if ((current && !current.global) || (next && !next.global))
    changes[customKey] = fields.filter((f) => !f.global)
  // Demoting a global type keeps its mappings here. Remove every other
  // reference so that sharing it again can never revive an old mapping.
  if (current?.global && !next?.global) {
    if (sharedKey) {
      for (const [key, kind] of Object.entries(shared))
        if (kind === id) {
          if (next && !fields.some((f) => !f.global && f.id === rules[key])) rules[key] = id
          delete shared[key]
        }
      changes[sharedKey] = shared
      changes[ruleKey] = rules
    }
    const all = await chrome.storage.local.get(null)
    for (const [key, stored] of Object.entries(all)) {
      if (!key.startsWith('rules:') || key === ruleKey) continue
      const siteRules = stored as Rules
      if (Object.values(siteRules).includes(id)) changes[key] = without(siteRules, id)
    }
  }
  await chrome.storage.local.set(changes)
  return { customFields: fields, rules }
}
