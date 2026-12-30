import { isRecordKind, keyOf, profileSampleKeys } from './catalog'
import { isCustomKind } from './custom'
import {
  classify,
  simulation,
  label,
  norm,
  profileSampleKind,
  trustedContactSwitch,
  type Control,
} from './detect'
import { forSubject, subject } from './context'
import { candidates, chooseOption } from './values'
import { sampleFile } from './files'
import {
  describeWidget,
  fillWidget,
  restoreWidget,
  widgetSelector,
  widgetValue,
  type Widget,
} from './widgets'
import {
  places,
  fileKinds,
  isTestAnswer,
  sandboxKinds,
  ssnKinds,
  type Field,
  type Kind,
  type PageRequest,
  type Result,
} from './model'

type Item = Field & { el: Control; radios?: HTMLInputElement[]; control?: Widget }
type Snapshot = { value: string; files?: FileList; selected?: HTMLInputElement | null }
type Write = { key: string; kind: Kind; after: Snapshot }
type Edit = { item: Item; before: Snapshot; after: Snapshot; replaced?: Item; previous?: Write }

// Some apps replace a dependent select when its parent changes. Only wait on
// controls that are loading, and bound the wait for an unresponsive widget.
async function settleChoices(container: Element) {
  const deadline = performance.now() + 900
  await pause(45)
  while (
    performance.now() < deadline &&
    container.isConnected &&
    container.querySelector(
      'select[aria-busy=true], [aria-busy=true] select, select:disabled:has(option:only-child[value=""])',
    )
  ) {
    await pause(35)
  }
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function snapshot({ el, radios, control }: Pick<Item, 'el' | 'radios' | 'control'>): Snapshot {
  if (control) return { value: widgetValue(control) }
  if (radios) return { value: '', selected: radios.find((r) => r.checked) ?? null }
  if (el instanceof HTMLInputElement && el.type === 'checkbox')
    return { value: el.checked ? 'checked' : '' }
  if (el.type === 'file') return { value: '', files: (el as HTMLInputElement).files! }
  return { value: el.value }
}
function equal(a: Snapshot, b: Snapshot) {
  return a.value === b.value && a.selected === b.selected && a.files === b.files
}
function announce(el: Control) {
  for (const type of ['input', 'change'])
    el.dispatchEvent(new Event(type, { bubbles: true, composed: true }))
}
function setValue(el: Control, value: string) {
  // React may track assignments through its own instance accessor.
  const proto =
    el instanceof HTMLSelectElement
      ? HTMLSelectElement.prototype
      : el instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value)
  announce(el)
}
async function restore({ item, before, after }: Edit) {
  const { el, radios } = item
  if (!el.isConnected || !equal(snapshot(item), after)) return false
  if (item.control) return restoreWidget(item.control, before.value)
  if (radios) {
    if (before.selected) before.selected.click()
    else if (after.selected) {
      after.selected.checked = false
      announce(after.selected)
    }
  } else if (el.type === 'checkbox') {
    el.click()
  } else if (before.files) {
    ;(el as HTMLInputElement).files = before.files
    announce(el)
  } else setValue(el, before.value)
  return equal(snapshot(item), before)
}
function isValid(el: Control, value: string) {
  const copy = el.cloneNode(true) as HTMLInputElement
  copy.value = value
  return (
    !!copy.value &&
    copy.validity.valid &&
    copy.value.length >= copy.minLength &&
    (copy.maxLength < 0 || copy.value.length <= copy.maxLength)
  )
}
function invalid(el: Control) {
  if (!el.validity.valid || el.getAttribute('aria-invalid') === 'true') return true
  const wrapper = el.parentElement
  if (!wrapper || wrapper.querySelectorAll('input,select,textarea,button[role=combobox]').length !== 1)
    return false
  const alert = wrapper.querySelector<HTMLElement>(
    '[role=alert],.invalid-feedback,.field-error,small.error',
  )
  return !!(alert?.innerText.trim() && alert.getClientRects().length)
}

// Respect unambiguous sibling controls without sending their values to the popup
// or persisting them in the generated profile.
function valuesFor(item: Item, kind: Kind, req: PageRequest, fields: Item[]) {
  if (isCustomKind(kind)) {
    const value = req.customValues[kind]
    return value ? [value] : []
  }
  // A sibling about to be replaced cannot supply the old person's value.
  const replacing = (field: Item) =>
    !field.locked && req.action === 'refill' && (field.generated || req.replaceManual === true)
  function sibling(type: Kind, allowed: string[]) {
    const sources = fields.filter(
      (f) =>
        f.kind === type &&
        !replacing(f) &&
        f.group === item.group &&
        allowed.includes(f.el.type) &&
        f.el.isConnected &&
        f.el !== item.el,
    )
    if (sources.length !== 1) return
    const el = sources[0].el
    if ((el instanceof HTMLButtonElement ? el.textContent : el.value) && !invalid(el)) return el
  }
  function amount(type: Kind) {
    const value = sibling(type, ['text', 'number'])?.value.trim().replace(/^\$/, '').replaceAll(',', '')
    if (value && /^\d{1,10}(\.\d{1,2})?$/.test(value)) return Number(value)
  }
  if (kind === 'choice')
    return [req.answer, req.answer === 'Yes' ? 'true' : 'false', req.answer === 'Yes' ? '1' : '0']
  if (ssnKinds.includes(kind)) {
    // The 999 prefix is outside SSN allocation. Only fixed fixtures are allowed.
    const zeros = req.ssnFixture !== 'reserved' || fields.some((f) => f.zeroOnlySsn)
    const test = zeros ? '000-00-0000' : '999-12-3456'
    if (kind === 'last4') return [test.slice(-4)]
    const raw = test.replaceAll('-', '')
    return item.el.type === 'password' || item.el.inputMode === 'numeric' ? [raw, test] : [test, raw]
  }
  if (isRecordKind(kind)) {
    const value = req.record[keyOf(kind)]
    return [Array.isArray(value) ? value.join(', ') : String(value)]
  }
  const profile = { ...forSubject(req.profile, subject(item.el)) }
  if (
    kind === 'country' &&
    /country of (birth|citizenship)/.test(norm(item.label)) &&
    fields.some(
      (f) =>
        f.control?.type === 'radio' &&
        f.control.buttons.some(
          (b) =>
            b.getAttribute('aria-checked') === 'true' &&
            /visa|green card|permanent resident/.test(norm([b.value, label(b)].join(' '))),
        ),
    )
  )
    return ['Canada', 'CAN', 'CA', 'United Kingdom', 'GBR']
  if (
    kind === 'monthly' ||
    (kind === 'salary' && (item.el instanceof HTMLSelectElement || item.control?.type === 'list'))
  ) {
    profile.salary = amount('salary') ?? profile.salary
  }
  if (['employmentYears', 'experience', 'retirementYear', 'frequency', 'age'].includes(kind)) {
    profile.birth = sibling('birth', ['date'])?.value ?? profile.birth
  }
  if (kind === 'city' || kind === 'zip') {
    const state = sibling('state', ['text', 'select-one', 'button'])
    if (state) {
      const label =
        state instanceof HTMLSelectElement ? state.selectedOptions[0]?.text : state.textContent
      const names = [state.value, label || ''].map(norm)
      const place = places.find(
        ([, code, name]) =>
          names.includes(norm(code)) ||
          names.includes(norm(name)) ||
          names.includes(norm(name + ' ' + code)),
      )
      if (place) {
        profile.city = place[0]
        profile.zip = place[3]
      }
    }
  }
  const ceiling =
    kind === 'deposit' ? amount('liquidWorth') : kind === 'liquidWorth' ? amount('netWorth') : undefined
  const options = candidates(kind, profile, req.prefs, item.el, ceiling)
  if (kind !== 'password' && kind !== 'email') return options
  // Pair only an unambiguous confirmation with its primary field in this form.
  // Never copy logins or reveal a password through a text input.
  const section = (f: Item) => f.el.getAttribute('autocomplete')?.match(/section-\S+/i)?.[0]
  const confirmation = /\b(confirm|confirmation|repeat|retype|reenter|re enter|again|verify)\b/
  const confirm = (f: Item) => confirmation.test(norm([f.label, f.el.name, f.el.id].join(' ')))
  let peers = fields.filter(
    (f) =>
      !f.protected &&
      f.kind === kind &&
      f.group === item.group &&
      section(f) === section(item) &&
      f.el.isConnected &&
      f.el instanceof HTMLInputElement &&
      (kind === 'email' || (f.el.type === 'password' && f.el.autocomplete !== 'current-password')),
  )
  // Additional email controls need an exact match, e.g. email + confirmEmail.
  // Duplicate names stay ambiguous. Keep the stricter password pairing rule.
  if (kind === 'email' && peers.length > 2) {
    const base = (f: Item) =>
      norm(f.el.name || f.label)
        .replace(confirmation, '')
        .trim()
    const name = base(item)
    if (!name) return options
    peers = peers.filter((f) => base(f) === name)
  }
  if (peers.length !== 2 || !peers.includes(item) || peers.filter(confirm).length !== 1) return options
  const other = peers.find((f) => f !== item)!
  // A confirmation may be rendered before its primary. When both are being
  // replaced, derive them from the new person instead of copying stale data.
  if ((confirm(item) || other.locked) && other.el.value && !replacing(other)) {
    if (
      kind === 'password' &&
      !options.includes(other.el.value) &&
      !peers.every((f) => f.el.getAttribute('autocomplete') === 'new-password')
    )
      return []
    return [other.el.value]
  }
  return options.filter((v) => isValid(other.el, v))
}
async function fillItem(item: Item, kind: Kind, req: PageRequest, fields: Item[]) {
  const { el, radios } = item
  const values = valuesFor(item, kind, req, fields)
  if (item.control) return fillWidget(item.control, kind, values, req.profile.birth)
  if (el.type === 'checkbox') {
    if (!(el as HTMLInputElement).checked) el.click()
    if (!(el as HTMLInputElement).checked) return 'Selection rejected'
  } else if (radios) {
    const radio =
      kind === 'option'
        ? radios[0]
        : (radios.find((r) =>
            values.some((v) =>
              [label(r), r.value].some((s) => s.trim().toLowerCase() === v.trim().toLowerCase()),
            ),
          ) ??
          (kind === 'record.blood_type' || isCustomKind(kind)
            ? undefined
            : radios.find((r) => values.some((v) => [label(r), r.value].map(norm).includes(norm(v))))))
    if (!radio) return 'No matching option'
    if (!radio.checked) radio.click()
    if (!radio.checked) return 'Selection rejected'
  } else if (el instanceof HTMLSelectElement) {
    const opt = chooseOption([...el.options], values, kind)
    if (!opt) return 'No matching option'
    if (el.value !== opt.value) setValue(el, opt.value)
  } else if (item.file) {
    const file = await sampleFile(el as HTMLInputElement, kind, req.profile, req.prefs.size)
    if (!file) return 'Unsupported file type'
    const transfer = new DataTransfer()
    transfer.items.add(file)
    ;(el as HTMLInputElement).files = transfer.files
    announce(el)
    if (!(el as HTMLInputElement).files?.length) return 'Attachment rejected'
  } else {
    const phone = kind === 'phone' || (['phoneDigits', 'international'].includes(kind) && !item.custom)
    const valid = [...new Set(values)].filter((value) => isValid(el, value))
    if (!valid.length && phone && kind !== 'phone') {
      valid.push(...valuesFor(item, 'phone', req, fields).filter((v) => isValid(el, v)))
    }
    if (!valid.length) return 'No value fits the constraints'
    const tried = new Set<string>()
    for (let attempt = 0; attempt < (phone ? 8 : 5); attempt++) {
      // Hints can change on blur when the page explains why it rejected a phone.
      const options =
        phone && attempt ? valuesFor(item, 'phone', req, fields).filter((v) => isValid(el, v)) : valid
      const value = options.find((v) => !tried.has(v))
      if (!value || !el.isConnected) break
      tried.add(value)
      setValue(el, value)
      if (phone || kind === 'international' || kind === 'phoneDigits' || ssnKinds.includes(kind)) {
        el.dispatchEvent(new FocusEvent('blur'))
        el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
      }
      await pause(phone ? 160 : item.simulation ? 0 : 18)
      if (el.isConnected && el.value && !invalid(el)) return
    }
    if (!el.value) return 'Page cleared this value'
  }
}
function visible(el: Control) {
  return (
    !el.matches(
      ':disabled,[readonly],[hidden],input[type=hidden],input[type=submit],input[type=reset],input[type=button],input[type=image],input[type=color],input[type=range],select[multiple]',
    ) &&
    (!el.matches('input[type=checkbox]:not([required])') || trustedContactSwitch(el)) &&
    !el.closest('[inert],[aria-hidden="true"],[aria-disabled="true"]') &&
    el.getClientRects().length > 0 &&
    getComputedStyle(el).visibility === 'visible' &&
    !!el.offsetWidth
  )
}

export function createRunner() {
  let nextId = 1,
    busy = false
  const ids = new WeakMap<Element, number>()
  const id = (el: Element) => {
    if (!ids.has(el)) ids.set(el, nextId++)
    return ids.get(el)!
  }
  const history: Edit[][] = []
  // Locks live in this document's isolated world, independently of the popup,
  // profile and undo history. Never copy the field's value to remember a lock.
  const locks = new Map<number, { form: number; key: string; el: WeakRef<Control>; unique: boolean }>()
  const canUndo = () =>
    history.at(-1)?.some(({ item }) => item.el.isConnected && !locks.has(item.id)) ?? false
  // Ownership lasts for the life of a control, independently of the undo limit.
  // Record only that the user intervened, never the value they supplied.
  const writes = new WeakMap<Control, Write>()
  const touched = new WeakSet<Control>()
  const members = (field: Pick<Item, 'el' | 'radios' | 'control'>) =>
    field.radios ?? field.control?.buttons ?? [field.el]
  // Closing the branch deletes its children on controlled forms. Check before
  // restoring any fields, while we can still distinguish edits from our writes.
  function keepContactOpen(item: Item, req: PageRequest) {
    if (!item.profileSample || !trustedContactSwitch(item.el)) return false
    const section = item.el.closest('fieldset,section')
    const form = scan(req).find((f) => f.id === id(item.el.form!))
    return form?.fields.some(
      (field) =>
        field.el !== item.el &&
        (field.locked || field.keep) &&
        (section?.contains(field.el) || subject(field.el) === 'contact'),
    )
  }
  function manualInput(event: Event) {
    if (busy || !event.isTrusted || !(event.target instanceof Element)) return
    const target =
      event.type === 'click'
        ? event.target.closest<HTMLButtonElement>(
            'button[role=radio],button[role=checkbox],button[aria-pressed]',
          )
        : event.target.closest<Control>('input,select,textarea')
    if (target) touched.add(target)
  }
  document.addEventListener('input', manualInput, true)
  document.addEventListener('change', manualInput, true)
  document.addEventListener('click', manualInput, true)
  function ownership(field: Pick<Item, 'el' | 'radios' | 'control' | 'key'>, now: Snapshot) {
    const write = writes.get(field.el)
    const edited = members(field).some((el) => touched.has(el))
    const last = write?.key === field.key ? write : undefined
    const keep = edited || (!!last && !equal(now, last.after))
    return {
      generated: keep ? undefined : last,
      keep,
    }
  }
  function scan(req: PageRequest) {
    const forms = new Map<number, { id: number; name: string; fields: Item[] }>()
    const controls = [
      ...document.querySelectorAll<Control>('input,textarea,select,' + widgetSelector),
    ].filter(visible)
    const seen = new Set<Control>()
    for (const el of controls) {
      if (seen.has(el)) continue
      const widget = el instanceof HTMLButtonElement ? describeWidget(el) : undefined
      if (el instanceof HTMLButtonElement && !widget) continue
      const control = widget?.widget
      const form = el.form || el.closest('[role=form]') || document.body
      const fid = id(form)
      const name =
        forms.get(fid)?.name ??
        (
          form.getAttribute('aria-label') ||
          form.querySelector('legend,h1,h2,h3')?.textContent ||
          form.getAttribute('name') ||
          'Form ' + (forms.size + 1)
        )
          .trim()
          .slice(0, 64)
      if (!forms.has(fid)) forms.set(fid, { id: fid, name, fields: [] })
      const radios =
        el.type === 'radio'
          ? controls.filter(
              (r): r is HTMLInputElement =>
                r.type === 'radio' && r.form === el.form && r.name === el.name && !!el.name,
            )
          : undefined
      if (radios && !radios.length) continue
      radios?.forEach((r) => seen.add(r))
      const title = radios
        ? el.closest('fieldset')?.querySelector('legend')?.textContent || el.name
        : widget?.title || label(el)
      const sample = !widget && profileSampleKind(el, radios)
      const type = sample
        ? { kind: sample, protected: !req.profileSamples }
        : (widget ?? classify(el, title, radios))
      const scope = el.getAttribute('autocomplete')?.match(/\bsection-\S+/i)?.[0]
      const key = JSON.stringify([
        form.getAttribute('name') || form.id || name,
        el.name || el.id || norm(title),
        el.type,
        ...(scope ? [scope] : []),
      ]).slice(0, 320)
      // Recheck the detected control even if a saved mapping already exists.
      const editable = !sample && !type.protected && !['check', 'choice'].includes(type.kind)
      const allowCustom =
        editable &&
        !['file', 'password', 'checkbox'].includes(el.type) &&
        (!control || control.type === 'list' || control.type === 'radio') &&
        type.kind !== 'password' &&
        !ssnKinds.includes(type.kind) &&
        !sandboxKinds.includes(type.kind) &&
        !(isRecordKind(type.kind) && profileSampleKeys.includes(keyOf(type.kind)))
      const rule = req.rules[key]
      const custom =
        editable && !!rule && (!isCustomKind(rule) || (allowCustom && !!req.customValues[rule]))
      const kind = custom ? rule : type.kind
      const localSimulation = simulation(el)
      const restrictedMapping =
        !sample && !localSimulation && isRecordKind(kind) && profileSampleKeys.includes(keyOf(kind))
      const group = {
        contact: 'Trusted contact',
        mailing: 'Mailing',
        work: 'Work',
        applicant: undefined,
      }[subject(el)]
      const now = snapshot({ el, radios, control })
      const filled = !!(now.value || now.files?.length || now.selected)
      const { generated, keep } = ownership({ el, radios, control, key }, now)
      const error = filled && invalid(el) ? 'Check value' : undefined
      forms.get(fid)!.fields.push({
        id: id(el),
        locked: locks.has(id(el)),
        el,
        radios,
        control,
        widget: !!widget,
        label: title,
        group,
        kind,
        key,
        simulation: localSimulation,
        profileSample: !!sample,
        zeroOnlySsn:
          ssnKinds.includes(kind) &&
          (el.getAttribute('pattern') === '000-00-0000' ||
            (el.getAttribute('placeholder') === '000-00-0000' && localSimulation)),
        protected: type.protected || restrictedMapping,
        custom,
        allowCustom,
        file: el.type === 'file',
        generated: !!generated,
        keep: keep || (filled && !generated),
        repair:
          !!generated &&
          filled &&
          !control &&
          !radios &&
          el.type !== 'file' &&
          el.type !== 'checkbox' &&
          (!!error || kind !== generated.kind),
        filled,
        error,
      })
    }
    // A framework may replace a dependent control. Follow it only inside
    // the same form and only if the key was and still is unambiguous.
    for (const [oldId, lock] of locks) {
      if (!lock.unique || lock.el.deref()?.isConnected) continue
      const matches = forms.get(lock.form)?.fields.filter((f) => f.key === lock.key)
      if (matches?.length !== 1 || matches[0].locked) continue
      const next = matches[0]
      locks.delete(oldId)
      locks.set(next.id, { ...lock, el: new WeakRef(next.el) })
      next.locked = true
    }
    return [...forms.values()].sort((a, b) => b.fields.length - a.fields.length)
  }
  return async (req: PageRequest): Promise<Result> => {
    if (req.origin !== location.origin) throw new Error('Page changed. Reopen Fablefill.')
    if (busy) throw new Error('Another fill is in progress.')
    busy = true
    try {
      const response = (message?: string, changed?: number, issues?: string[]) => ({
        forms: scan(req).map((form) => ({
          ...form,
          fields: form.fields.map(({ el, radios, control, ...f }) => f),
        })),
        undo: canUndo(),
        message,
        changed,
        issues,
      })
      for (let i = history.length - 1; i >= 0; i--) {
        if (!history[i].some((e) => e.item.el.isConnected)) history.splice(i, 1)
      }
      if (req.action === 'scan') return response()
      if (req.action === 'undo') {
        if (!canUndo()) return response('No unlocked changes to undo', 0)
        const edits = history
          .pop()!
          .filter(({ item }) => !locks.has(item.id) && !keepContactOpen(item, req))
        const dependent = edits.filter(
          (e) => e.replaced && e.item.el.isConnected && equal(snapshot(e.item), e.after),
        )
        const owner = dependent[0]?.item.el.form
        const attempted: Edit[] = []
        for (const e of edits.reverse())
          if (
            !dependent.includes(e) &&
            !members(e.item).some((el) => touched.has(el)) &&
            (await restore(e))
          )
            attempted.push(e)
        if (dependent.length) {
          await settleChoices(owner || document.body)
          const controls = scan(req).flatMap((f) => f.fields)
          for (const edit of dependent) {
            const matches = controls.filter(
              (f) => f.el.form === owner && f.key === edit.item.key && !f.protected && !f.locked,
            )
            const next = matches[0]
            if (matches.length !== 1 || !(next.el instanceof HTMLSelectElement) || next.el.value)
              continue
            if (![...next.el.options].some((o) => o.value === edit.before.value)) continue
            setValue(next.el, edit.before.value)
            for (const batch of history) {
              for (const prior of batch) if (prior.item.el === edit.replaced?.el) prior.item = next
            }
            edit.item = next
            attempted.push(edit)
          }
        }
        await pause(50)
        const restored = attempted.filter((e) => equal(snapshot(e.item), e.before))
        for (const edit of restored) {
          if (edit.previous) writes.set(edit.item.el, edit.previous)
          else writes.delete(edit.item.el)
          if (edit.item.keep) touched.add(edit.item.el)
        }
        const count = restored.length
        const issues = edits
          .filter((e) => !restored.includes(e))
          .map((e) => e.item.label + ' · Changed or controlled by the page')
        return response('Restored ' + count + ' field' + (count === 1 ? '' : 's'), count, issues)
      }
      const forms = scan(req)
      const focused = (i: Item) =>
        i.el === document.activeElement ||
        i.radios?.includes(document.activeElement as HTMLInputElement) ||
        i.control?.buttons.includes(document.activeElement as HTMLButtonElement)
      const form = req.form
        ? forms.find((f) => f.id === req.form)
        : forms.find((f) => f.fields.some(focused)) || forms[0]
      if (!form) return response('No matching form', 0)
      if (req.action === 'locate' || req.action === 'toggleLock') {
        const field = form.fields.find((f) => f.id === req.field)
        if (!field) return response('Field changed. Scan again.')
        if (req.action === 'toggleLock') {
          if (field.locked) locks.delete(field.id)
          else
            locks.set(field.id, {
              form: form.id,
              key: field.key,
              el: new WeakRef(field.el),
              unique: form.fields.filter((f) => f.key === field.key).length === 1,
            })
          return response()
        }
        field.el.scrollIntoView({ block: 'center' })
        field.el.focus({ preventScroll: true })
        return response()
      }
      const owner = form.fields[0]?.el.form || document.body
      // Preserve existing values, including manual selections that revealed new
      // fields. Retain that decision if the app clears a field during this pass.
      const replaceManual = req.action === 'refill' && req.replaceManual === true
      const kept = new Set(
        form.fields.filter((f) => f.locked || (f.keep && !replaceManual)).map((f) => f.id),
      )
      // Retain the previous selection for undo if a dependent menu gets rebuilt.
      const choices = new Map(
        form.fields
          .filter(
            (f) =>
              f.el instanceof HTMLSelectElement &&
              !f.locked &&
              (f.generated || (replaceManual && f.filled && !f.protected)) &&
              form.fields.filter((peer) => peer.key === f.key).length === 1,
          )
          .map((f) => [f.key, { item: f, before: snapshot(f) }]),
      )
      const edits: Edit[] = []
      const issues: string[] = []
      const visited = new Set<number>()
      const single = req.action === 'focused' || req.action === 'one'
      for (let pass = 0; pass < 4; pass++) {
        const current = pass === 0 ? form : scan(req).find((f) => f.id === form.id)
        if (!current) break
        const start = edits.length
        for (const item of current.fields) {
          if (item.locked || visited.has(item.id) || !item.el.isConnected || !visible(item.el)) continue
          if (req.action === 'one' && item.id !== req.field) continue
          if (req.action === 'focused' && !focused(item)) continue
          visited.add(item.id)
          const before = snapshot(item)
          const { generated, keep } = ownership(item, before)
          // An unchecked sample box can be an explicit choice, especially
          // when the user closed the trusted contact section after a fill.
          if (!single && !replaceManual && keep && item.profileSample && item.kind === 'check') continue
          if (!single && item.radios && item.el.form) {
            const group = item.el.form.elements.namedItem(item.el.name)
            if (group instanceof RadioNodeList && group.value && !before.selected) continue
          }
          const original = choices.get(item.key)
          const replaced =
            req.action === 'refill' &&
            original &&
            !before.value &&
            item.el instanceof HTMLSelectElement &&
            (!original.item.el.isConnected || original.item.el === item.el)
              ? original
              : undefined
          if (req.action === 'refill') {
            if (kept.has(item.id)) continue
            if (
              !replaceManual &&
              !replaced &&
              !generated &&
              (keep || before.value || before.files?.length || before.selected)
            )
              continue
          } else if (
            !single &&
            (before.value || before.files?.length || before.selected) &&
            !(item.repair && generated)
          )
            continue
          const kind = req.kind || item.kind
          const note = (reason: string) => issues.push(item.label + ' · ' + reason)
          if (isCustomKind(kind) && (!item.allowCustom || !req.customValues[kind])) {
            note('Custom field unavailable')
            continue
          }
          // Never extend this permission to saved mappings, context menu
          // overrides or a field that changed while the form was filling.
          if (item.profileSample) {
            if (
              !req.profileSamples ||
              kind !== item.kind ||
              profileSampleKind(item.el, item.radios) !== kind
            ) {
              note(req.profileSamples ? 'Protected' : 'Enable profile samples')
              continue
            }
          } else if (
            isRecordKind(kind) &&
            profileSampleKeys.includes(keyOf(kind)) &&
            !simulation(item.el)
          ) {
            note('Test profile only')
            continue
          }
          if (isTestAnswer(item) && req.answer === 'Manual') {
            note('Manual test answers')
            continue
          }
          if (item.protected || kind === 'skip') {
            note(item.protected ? 'Protected' : 'Choose a field type')
            continue
          }
          if (item.file !== fileKinds.includes(kind) || (item.file && !req.files)) {
            note('Attachment skipped')
            continue
          }
          if (ssnKinds.includes(kind) && !req.ssn) {
            note('Enable test SSNs')
            continue
          }
          if (sandboxKinds.includes(kind) && !req.sandbox) {
            note('Sandbox mode required')
            continue
          }
          try {
            const error = await fillItem(item, kind, req, current.fields)
            if (error) note(error)
          } catch {
            note('Unsupported control')
          }
          const after = snapshot(item)
          if (!equal(before, after)) {
            edits.push({
              item: { ...item, kind },
              before: replaced?.before ?? before,
              after,
              replaced: replaced?.item,
              previous: replaced?.item.generated ? writes.get(replaced.item.el) : generated,
            })
            writes.set(item.el, { key: item.key, kind, after })
            for (const el of members(item)) touched.delete(el)
          } else if (item.repair && invalid(item.el)) note('Still invalid. Choose another field type')
          if (single) break
        }
        if (single || edits.length === start) {
          await pause(45)
          break
        }
        if (
          edits
            .slice(start)
            .some((e) => e.item.el instanceof HTMLSelectElement || e.item.radios || e.item.control)
        )
          await settleChoices(owner)
        else await pause(45)
      }
      if (edits.length) {
        history.push(edits)
        if (history.length > 8) history.shift()
      }
      for (const { item } of edits) {
        if (!item.el.isConnected || invalid(item.el))
          issues.push(item.label + ' · Check page validation')
      }
      const changed = edits.length
      const preserved = req.action === 'refill' && kept.size ? ' · Preserved ' + kept.size : ''
      const message = changed
        ? 'Updated ' + changed + ' field' + (changed === 1 ? '' : 's')
        : 'No fields changed'
      return response(message + preserved, changed, issues)
    } finally {
      busy = false
    }
  }
}
