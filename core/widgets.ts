import { classify, declarationOptions, label, norm, references, simulation } from './detect'
import type { Kind } from './model'
import { isCustomKind } from './custom'
import { chooseOption } from './values'

export const widgetSelector = [
  '[role=combobox]',
  '[aria-haspopup=listbox]',
  '[aria-haspopup=dialog]',
  '[role=radio][aria-checked]',
  '[role=checkbox][aria-checked]',
  '[aria-pressed]',
  '[id*="birth" i]',
  '[id="dob" i]',
]
  .map((selector) => 'button[type=button]' + selector)
  .join(',')

type Button = HTMLButtonElement
export type Widget = { type: 'calendar' | 'list' | 'radio' | 'pressed' | 'check'; buttons: Button[] }
const checked = (b: Button) => b.matches('[aria-checked=true],[aria-pressed=true]')
const available = (el: HTMLElement) =>
  el.isConnected &&
  !!el.getClientRects().length &&
  getComputedStyle(el).visibility === 'visible' &&
  !el.matches(':disabled,[aria-disabled=true],[data-disabled],[hidden]') &&
  !el.closest('[inert],[aria-hidden=true]')
const text = (el: HTMLElement) => el.textContent?.trim().replace(/\s+/g, ' ') || ''
const optionLabel = (b: Button) =>
  b.labels?.[0]?.textContent?.trim() || b.getAttribute('aria-label') || text(b) || b.value

export function describeWidget(el: Button) {
  const title = label(el)
  const result = classify(el, title)
  const single = (type: Widget['type']) => ({ ...result, title, widget: { type, buttons: [el] } })
  if (el.matches('[role=checkbox]')) return single('check')
  if (el.matches('[role=combobox],[aria-haspopup=listbox]') && !el.matches('[aria-haspopup=dialog]'))
    return single('list')
  if (el.matches('[aria-pressed],[role=radio]')) {
    const radio = el.matches('[role=radio]')
    const group = el.closest(radio ? '[role=radiogroup],fieldset' : 'fieldset,[role=group]')
    if (!group) return
    const buttons = [
      ...group.querySelectorAll<Button>(
        radio ? 'button[type=button][role=radio][aria-checked]' : 'button[type=button][aria-pressed]',
      ),
    ].filter(
      (b) =>
        b.closest(radio ? '[role=radiogroup],fieldset' : 'fieldset,[role=group]') === group &&
        available(b),
    )
    if (buttons.length < 2 || buttons[0] !== el) return
    const heading =
      group.getAttribute('aria-label') ||
      references(group, 'aria-labelledby') ||
      group.querySelector('legend')?.textContent?.trim() ||
      ''
    const none = buttons.some((b) => /^none of (the |these )?above/i.test(text(b)))
    if (!radio && !none) return // unrelated toggle buttons, never guess
    const declaration = none || declarationOptions(buttons.map((b) => [optionLabel(b), b.value]))
    const info = classify(el, heading)
    const widget: Widget = { type: radio ? 'radio' : 'pressed', buttons }
    const kind: Kind = declaration ? 'choice' : info.kind === 'skip' ? 'option' : info.kind
    return {
      title: heading || 'Radio group',
      widget,
      kind,
      protected: declaration ? !simulation(el) : info.protected,
    }
  }
  if (
    result.kind === 'birth' &&
    !result.protected &&
    !el.matches('[aria-haspopup=listbox]') &&
    (el.getAttribute('aria-haspopup') === 'dialog' ||
      /^(?:select|choose|pick|open|date of birth|mm.dd.yyyy|dob|\d)/i.test(text(el))) &&
    !/edit|delete|remove|submit|clear|reset|verify|save|confirm/i.test(text(el) + ' ' + title)
  )
    return single('calendar')
}

export function widgetValue({ type, buttons }: Widget) {
  const el = buttons[0]
  if (type === 'check' || type === 'radio' || type === 'pressed')
    return buttons.flatMap((b, i) => (checked(b) ? [String(i)] : [])).join(',')
  const value = text(el)
  if (
    el.hasAttribute('data-placeholder') ||
    /^(?:please )?(select|choose|pick|mm.dd.yyyy|date of birth|dob)\b/i.test(value)
  )
    return ''
  return value
}
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
async function waitFor<T>(read: () => T, timeout = 650) {
  const deadline = performance.now() + timeout
  do {
    await delay(20)
    const value = read()
    if (value) return value
  } while (performance.now() < deadline)
}
function key(el: HTMLElement, key: string) {
  el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
}
async function open(el: Button, role: 'dialog' | 'listbox') {
  const visible = () =>
    [...document.querySelectorAll<HTMLElement>('[role=' + role + ']')].filter(available)
  const old = new Set(visible())
  const find = () => {
    const controls = el.getAttribute('aria-controls')
    const candidates = visible().filter((x) => !old.has(x) && (!controls || x.id === controls))
    if (candidates.length === 1) return candidates[0]
  }
  if (el.getAttribute('aria-expanded') === 'true') return
  if (role === 'listbox') {
    // Radix opens on keydown even if the trigger previously received mouse events.
    key(el, 'ArrowDown')
    const list = await waitFor(find, 120)
    if (list || el.getAttribute('aria-expanded') === 'true') return list || waitFor(find)
  }
  el.click()
  return waitFor(find)
}

async function selectDate(dialog: HTMLElement, iso: string) {
  const [year, month] = iso.split('-')
  const select = (part: string) =>
    [...dialog.querySelectorAll('select')].find((el) =>
      (label(el) + ' ' + el.className).toLowerCase().includes(part),
    )
  for (const part of ['year', 'month']) {
    const el = select(part)
    if (!el) continue
    const monthName = new Date(2000, +month - 1, 1)
      .toLocaleString('en-US', { month: 'short' })
      .toLowerCase()
    const zeroBased = [...el.options].some((o) => o.value === '0')
    const option = [...el.options].find((o) =>
      part === 'year'
        ? o.text.trim() === year
        : o.text.toLowerCase().startsWith(monthName) ||
          +o.text === +month ||
          (zeroBased && o.value === String(+month - 1)),
    )
    if (!option || option.disabled) return false
    if (el.value !== option.value) {
      el.value = option.value
      el.dispatchEvent(new Event('change', { bubbles: true }))
      await delay(45)
    }
  }
  // The same day number can occur twice. Require an exact date in the active grid.
  const button = await waitFor(() => {
    const matches = [
      ...dialog.querySelectorAll<Button>(
        '[role=grid] button[type=button],button[type=button][data-day]',
      ),
    ].filter(
      (b) =>
        available(b) &&
        !b.closest('[data-outside=true]') &&
        [
          b.dataset.day,
          b.closest('td,[role=gridcell]')?.getAttribute('data-day'),
          b.getAttribute('data-date'),
        ].includes(iso),
    )
    if (matches.length === 1) return matches[0]
  })
  button?.click()
  return !!button
}

async function chooseList(list: HTMLElement, values: string[], kind: Kind) {
  const options = await waitFor(() => {
    const nodes = [...list.querySelectorAll<HTMLElement>('[role=option]')].filter(
      (o) =>
        available(o) &&
        !o.closest('a,button:not([type=button])') &&
        o.closest('[role=listbox]') === list,
    )
    return nodes.length ? nodes : undefined
  })
  if (!options) return false
  const items = options.map(
    (o) => new Option(text(o), o.dataset.value || o.getAttribute('value') || text(o)),
  )
  if (declarationOptions(items.map((o) => [o.text, o.value]))) return false
  const choice = chooseOption(items, values, kind)
  if (!choice) return false
  options[items.indexOf(choice)].click()
  return choice.text
}

function matchesDate(value: string, iso: string) {
  const [y, m, d] = iso.split('-')
  return [iso, [m, d, y].join('/'), [Number(m), Number(d), y].join('/')].includes(value)
}
function choiceTarget({ type, buttons }: Widget, kind: Kind, values: string[]) {
  if (type === 'check' || kind === 'option') return buttons[0]
  if (type === 'pressed') return buttons.find((b) => /^none of/i.test(text(b)) === (values[0] === 'No'))
  if (isCustomKind(kind))
    return buttons.find((b) =>
      [optionLabel(b), b.value].some((s) => s.trim().toLowerCase() === values[0].trim().toLowerCase()),
    )
  const match = buttons.find((b) =>
    values.some((v) => [optionLabel(b), b.value].map(norm).includes(norm(v))),
  )
  if (match || kind !== 'choice' || values[0] !== 'No') return match
  // The local citizenship question has two negative branches instead of a literal No.
  return buttons.find((b) => /green card|permanent resident/i.test(optionLabel(b)))
}
export async function fillWidget(widget: Widget, kind: Kind, values: string[], date: string) {
  const { buttons, type } = widget
  const el = buttons[0]
  if (type === 'radio' || type === 'pressed' || type === 'check') {
    const target = choiceTarget(widget, kind, values)
    if (!target || !available(target)) return 'No matching option'
    if (!checked(target)) target.click()
    if (!(await waitFor(() => checked(target)))) return 'Selection rejected'
    return
  }
  const calendar = type === 'calendar'
  const popup = await open(el, calendar ? 'dialog' : 'listbox')
  if (!popup) return 'Open this control manually'
  try {
    const selected = calendar ? await selectDate(popup, date) : await chooseList(popup, values, kind)
    if (!selected) return calendar ? 'Date unavailable' : 'No matching option'
    const accepted = await waitFor(() =>
      calendar
        ? matchesDate(widgetValue(widget), date)
        : norm(widgetValue(widget)) === norm(String(selected)),
    )
    if (!accepted) return 'Check the selected value'
  } finally {
    if (available(popup)) {
      key(popup, 'Escape')
      await waitFor(() => !available(popup), 250)
    }
  }
}

export async function restoreWidget(widget: Widget, before: string) {
  const { buttons, type } = widget
  const el = buttons[0]
  if (type === 'check' || type === 'pressed') {
    for (const [i, b] of buttons.entries())
      if (checked(b) !== before.split(',').includes(String(i))) b.click()
  } else if (before && type === 'radio') buttons[+before]?.click()
  else if (before && type === 'list') await fillWidget(widget, 'text', [before], '')
  else if (before && type === 'calendar') {
    const parts = before.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
    const iso = parts
      ? parts[3] + '-' + parts[1].padStart(2, '0') + '-' + parts[2].padStart(2, '0')
      : before
    if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) await fillWidget(widget, 'birth', [], iso)
  } else {
    const target = type === 'radio' ? el.closest('[role=radiogroup]') : el
    const clear =
      target?.id &&
      target.parentElement?.querySelector<Button>(
        'button[type=button][aria-label^="Clear "][aria-controls="' + CSS.escape(target.id) + '"]',
      )
    if (clear && available(clear)) clear.click()
  }
  return !!(await waitFor(() => widgetValue(widget) === before, 100))
}
