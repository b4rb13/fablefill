import { makeRecord } from '../core/record'
import { changeLibrary, globalFieldsKey } from '../core/library'
import { customValue, type CustomField } from '../core/custom'
import { groupKey, editGroups, mapRule, privateRules, type SiteGroup } from '../core/groups'
import { defineBackground } from 'wxt/utils/define-background'
import {
  defaults,
  loopback,
  type SiteOptions,
  kinds,
  type Command,
  type LaunchMode,
  type PanelTarget,
  type UiMessage,
  type Kind,
  type PageRequest,
  type Person,
  type Preferences,
  type Request,
  type Result,
  type Rules,
  type State,
} from '../core/model'
import { makePerson, newEmail } from '../core/profile'

type Session = Pick<State, 'origin' | 'profile'>
async function run(cmd: Command, tab: chrome.tabs.Tab, panel?: PanelTarget): Promise<State> {
  if (
    panel &&
    (tab?.id !== panel.tabId ||
      tab.windowId !== panel.windowId ||
      !tab.url ||
      (panel.origin && panel.origin !== new URL(tab.url).origin))
  )
    throw new Error('Click Fablefill in the Chrome toolbar to connect this tab.')
  if (!tab.id || !tab.url || !/^https?:/.test(tab.url))
    throw new Error('Open a web form on an HTTP or HTTPS page, then click Fablefill.')
  const tabId = tab.id
  const target: chrome.scripting.InjectionTarget = panel?.documentId
    ? { tabId, documentIds: [panel.documentId] }
    : { tabId }
  // Pin both calls to the exact document scanned in this panel, even after
  // a same-origin navigation where Chrome keeps the activeTab grant.
  const [injected] = await chrome.scripting.executeScript({ target, files: ['fill.js'] })
  const documentId = injected.documentId
  const origin = new URL(tab.url).origin
  const tabKey = 'tab:' + tabId,
    ruleKey = 'rules:' + origin
  const siteKey = 'site:' + origin
  const customKey = 'custom:' + origin
  const data = await chrome.storage.local.get([
    'prefs',
    'siteGroups',
    'saved',
    ruleKey,
    siteKey,
    customKey,
    globalFieldsKey,
  ])
  let customFields = [
    ...((data[customKey] as CustomField[]) ?? []),
    ...((data[globalFieldsKey] as CustomField[]) ?? []),
  ]
  const storedSite = data[siteKey] as (Partial<SiteOptions> & { schema?: number }) | undefined
  const site: SiteOptions = {
    profileSamples: loopback(origin),
    autoRefill: false,
    files: false,
    sandbox: false,
    ssn: loopback(origin),
    ssnFixture: loopback(origin) || storedSite?.ssn ? 'zeros' : 'reserved',
    answer: 'No',
    ...storedSite,
  }
  // Before 1.1.1 these two controls were unavailable on their respective
  // origins, but their placeholder defaults were saved with other settings.
  if (storedSite && !storedSite.schema) {
    if (loopback(origin)) site.profileSamples = true
    else site.answer = 'No'
  }
  const current = (await chrome.storage.session.get(tabKey))[tabKey] as Session | undefined
  const session = current?.origin === origin ? current : null
  let prefs: Preferences = (data.prefs as Preferences) ?? defaults
  let saved: Person[] = (data.saved as Person[]) ?? []
  let local: Rules = (data[ruleKey] as Rules) ?? {}
  let siteGroups = (data.siteGroups as SiteGroup[]) ?? []
  if (cmd.action === 'saveGroup' || cmd.action === 'deleteGroup')
    siteGroups = await editGroups(cmd, siteGroups, origin, local, customFields)
  const group = siteGroups.find((g) => g.sites.includes(origin))
  const sharedKey = group && groupKey(group.id)
  const shared: Rules = sharedKey
    ? (((await chrome.storage.local.get(sharedKey))[sharedKey] as Rules) ?? {})
    : {}
  let profile: Person = session?.profile ?? makePerson(prefs)
  let request: Request = { action: 'scan' }
  switch (cmd.action) {
    case 'new':
      profile = makePerson(prefs)
      break
    case 'email':
      profile = { ...profile, id: crypto.randomUUID(), email: newEmail(profile.username, prefs.domain) }
      break
    case 'site':
      Object.assign(site, cmd.options)
      await chrome.storage.local.set({ [siteKey]: { ...site, schema: 2 } })
      break
    case 'toggleStar':
    case 'delete': {
      const id = cmd.action === 'delete' ? cmd.id : profile.id
      if (cmd.action === 'delete' || saved.some((p) => p.id === id))
        saved = saved.filter((p) => p.id !== id)
      else saved = [profile, ...saved]
      await chrome.storage.local.set({ saved })
      break
    }
    case 'load':
      profile = saved.find((p) => p.id === cmd.id) ?? profile
      break
    case 'settings':
      prefs = cmd.prefs
      await chrome.storage.local.set({ prefs })
      profile = makePerson(prefs)
      break
    case 'saveGroup':
    case 'deleteGroup':
      break
    case 'map':
      await mapRule(origin, group, local, shared, customFields, cmd.key, cmd.kind)
      break
    case 'saveCustom':
    case 'deleteCustom':
      ;({ customFields, rules: local } = await changeLibrary(
        cmd,
        customFields,
        local,
        origin,
        sharedKey,
        shared,
      ))
      break
    case 'clearRules':
      if (sharedKey) {
        for (const key of Object.keys(shared)) delete shared[key]
        for (const key of Object.keys(privateRules(local, customFields))) delete local[key]
        await chrome.storage.local.set({ [sharedKey]: shared, [ruleKey]: local })
      } else {
        local = {}
        await chrome.storage.local.remove(ruleKey)
      }
      break
    default:
      request = cmd
  }
  // A person switch may write only to the form shown in this popup. Never
  // fall back to another form if the page navigates or removes that form.
  if (
    site.autoRefill &&
    (cmd.action === 'new' || cmd.action === 'load' || cmd.action === 'settings') &&
    cmd.form &&
    session &&
    profile.id !== session.profile.id
  )
    request = { action: 'refill', form: cmd.form, replaceManual: cmd.replaceManual }
  if (profile !== session?.profile) await chrome.storage.session.set({ [tabKey]: { origin, profile } })
  const record = await makeRecord(profile)
  const rules = group ? { ...shared, ...privateRules(local, customFields) } : local
  // Keep the library in extension storage. Only pass mapped values to a fill.
  const customValues: PageRequest['customValues'] = {}
  const mapped = new Set(Object.values(rules))
  for (const field of customFields) {
    if (!mapped.has(field.id)) continue
    const value = customValue(field, profile.uuid)
    if (value) customValues[field.id] = value
  }
  const [response] = await chrome.scripting.executeScript({
    target: { tabId, documentIds: [documentId] },
    func: async (req: PageRequest) => {
      try {
        return await window.fablefill!(req)
      } catch (e) {
        return { error: e instanceof Error ? e.message : 'Unable to fill this page.' }
      }
    },
    args: [{ ...request, profile, record, prefs, rules, customValues, origin, ...site }],
  })
  const result = response?.result
  if (!result || 'error' in result)
    throw new Error(result?.error || 'Reopen the extension on this form.')
  return {
    group,
    siteGroups,
    documentId,
    origin,
    prefs,
    profile,
    record,
    result,
    saved,
    customFields,
    ...site,
    ruleCount: Object.keys(rules).length,
  }
}
async function quick(tab: chrome.tabs.Tab, command: Request) {
  if (!tab.id) return
  let result: Result | undefined
  try {
    result = (await run(command, tab)).result
  } catch {}
  const tabId = tab.id
  const text = result ? String(result.changed ?? 0) : '!'
  await chrome.action.setBadgeText({ tabId, text })
  await chrome.action.setBadgeBackgroundColor({ tabId, color: result?.changed ? '#3159ee' : '#af4211' })
  setTimeout(() => chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {}), 2500)
}
async function setLaunchMode(mode: LaunchMode) {
  await chrome.action.setPopup({ popup: mode === 'panel' ? '' : 'popup.html' })
}
async function restoreLaunchMode() {
  const { launchMode } = await chrome.storage.local.get('launchMode')
  await setLaunchMode(
    launchMode === 'panel' && typeof chrome.sidePanel?.open === 'function' ? 'panel' : 'popup',
  )
}
async function handleMessage(cmd: UiMessage, inPanel: boolean) {
  if (cmd.action === 'launch') {
    await setLaunchMode(cmd.mode)
    await chrome.storage.local.set({ launchMode: cmd.mode })
    return { mode: cmd.mode }
  }
  const { panel, ...command } = cmd
  if (inPanel && !panel) throw new Error('Connect a tab first.')
  const [tab] = await chrome.tabs.query(
    panel ? { active: true, windowId: panel.windowId } : { active: true, currentWindow: true },
  )
  return run(command, tab, panel)
}
export default defineBackground(() => {
  chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' })
  chrome.runtime.onStartup.addListener(restoreLaunchMode)
  chrome.action.onClicked.addListener((tab) => {
    // The toolbar click also grants activeTab when the panel is already open.
    chrome.sidePanel
      .open({ windowId: tab.windowId })
      .then(() =>
        chrome.runtime.sendMessage({ event: 'connectPanel', windowId: tab.windowId }).catch(() => {}),
      )
      .catch(async () => {
        await setLaunchMode('popup')
        await chrome.storage.local.set({ launchMode: 'popup' })
      })
  })
  chrome.runtime.onMessage.addListener((cmd: UiMessage, sender, reply) => {
    const inPanel = sender.url === chrome.runtime.getURL('sidepanel.html')
    if (!inPanel && sender.url !== chrome.runtime.getURL('popup.html')) return
    handleMessage(cmd, inPanel)
      .then(reply)
      .catch((e) => reply({ error: e.message }))
    return true
  })
  chrome.tabs.onRemoved.addListener((tabId) => chrome.storage.session.remove('tab:' + tabId))
  chrome.tabs.onUpdated.addListener(async (tabId, info) => {
    if (!info.url) return
    const key = 'tab:' + tabId
    const session = (await chrome.storage.session.get(key))[key] as Session | undefined
    if (session && session.origin !== new URL(info.url).origin) await chrome.storage.session.remove(key)
  })
  chrome.runtime.onInstalled.addListener(() => {
    void restoreLaunchMode()
    chrome.contextMenus.removeAll(() => {
      for (const kind of [
        'auto',
        'first',
        'last',
        'name',
        'email',
        'phone',
        'phoneDigits',
        'birth',
        'street',
        'city',
        'state',
        'zip',
        'company',
        'salary',
        'bio',
        'uuid',
      ] as const) {
        chrome.contextMenus.create({
          id: kind,
          title: kind === 'auto' ? 'Fill detected type' : kinds[kind],
          contexts: ['editable'],
        })
      }
    })
  })
  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (tab && !info.frameId)
      quick(tab, {
        action: 'focused',
        kind: info.menuItemId === 'auto' ? undefined : (info.menuItemId as Kind),
      })
  })
  chrome.commands.onCommand.addListener(async (command, tab) => {
    const current = tab ?? (await chrome.tabs.query({ active: true, currentWindow: true }))[0]
    if (current) await quick(current, { action: command === 'undo-fill' ? 'undo' : 'fill' })
  })
})
