export type CustomKind = `custom.${string}`
export type CustomField = {
  id: CustomKind
  name: string
  mode: 'fixed' | 'pattern'
  value: string
  global?: boolean
}

export function isCustomKind(kind: string): kind is CustomKind {
  return kind.startsWith('custom.')
}

const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const digits = '0123456789'

// The preview and the worker use the same deterministic sample. Renaming a
// type or changing only the person's email must not rotate their test ID.
export function customValue(field: CustomField, personUuid: string) {
  if (field.mode === 'fixed') return field.value
  let seed = 2166136261
  for (const char of personUuid + field.id) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619)
  let escaped = false
  let result = ''
  let generated = false
  for (const char of field.value) {
    if (escaped) {
      result += char
      escaped = false
    } else if (char === '\\') {
      escaped = true
    } else if (char === '#' || char === '?' || char === '*') {
      const pool = char === '#' ? digits : char === '?' ? letters : letters + digits
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      result += pool[Math.floor((seed / 2 ** 32) * pool.length)]
      generated = true
    } else result += char
  }
  if (escaped || !generated) return undefined
  return result
}

export function fieldError(field: CustomField, fields: CustomField[]) {
  const name = field.name.trim()
  if (!name || name.length > 48) return 'Enter a name up to 48 characters.'
  if (
    fields.some(
      (f) =>
        f.id !== field.id &&
        !!f.global === !!field.global &&
        f.name.toLowerCase() === name.toLowerCase(),
    )
  )
    return field.global
      ? 'A global field already has this name.'
      : 'A field on this site already has this name.'
  if (!field.value.trim() || field.value.length > 256) return 'Enter up to 256 characters.'
  if (field.mode === 'pattern' && !customValue(field, ''))
    return 'Include #, ? or * and escape any final backslash.'
}
