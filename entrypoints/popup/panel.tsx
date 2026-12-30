import React, { useEffect, useState, useRef } from 'react'
import type { PanelTarget } from '../../core/model'

// A global side panel belongs to one browser window. Recreate the workspace
// on tab or document changes to drop the old form, mappings and overwrite flag.
export function PanelHost({ children }: { children: (target: PanelTarget) => React.ReactNode }) {
  const [target, show] = useState<PanelTarget>()
  const [revision, reset] = useState(0)
  useEffect(() => {
    let disposed = false
    let windowId: number | undefined
    let activeId: number | undefined
    let generation = 0
    async function sync() {
      if (windowId === undefined) return
      const current = ++generation
      const [tab] = await chrome.tabs.query({ active: true, windowId })
      if (disposed || current !== generation) return
      activeId = tab?.id
      show(activeId ? { windowId, tabId: activeId } : undefined)
      reset((n) => n + 1)
    }
    const activate = (tab: { windowId: number }) => {
      if (tab.windowId === windowId) {
        show(undefined)
        void sync()
      }
    }
    const update = (id: number, change: { status?: string; url?: string }) => {
      if (id !== activeId) return
      if (change.status === 'loading') {
        generation++
        show(undefined)
      } else if (change.status === 'complete' || change.url) void sync()
    }
    const connect = (msg: { event?: string; windowId?: number }) => {
      if (msg.event === 'connectPanel' && msg.windowId === windowId) void sync()
    }
    chrome.tabs.onActivated.addListener(activate)
    chrome.tabs.onUpdated.addListener(update)
    chrome.runtime.onMessage.addListener(connect)
    void chrome.windows.getCurrent().then((w) => {
      windowId = w.id
      void sync()
    })
    return () => {
      disposed = true
      chrome.tabs.onActivated.removeListener(activate)
      chrome.tabs.onUpdated.removeListener(update)
      chrome.runtime.onMessage.removeListener(connect)
    }
  }, [])
  return target ? (
    <React.Fragment key={revision}>{children(target)}</React.Fragment>
  ) : (
    <div className="loading">Connecting to the active tab…</div>
  )
}

export function usePanelRefresh(
  panel: PanelTarget | undefined,
  documentId: string | undefined,
  origin: string | undefined,
  busy: React.RefObject<boolean>,
  rescan: () => void,
) {
  const scan = useRef(() => {})
  scan.current = rescan
  useEffect(() => {
    if (!panel || !documentId) return
    const port = chrome.tabs.connect(panel.tabId, { name: 'watch-form', documentId })
    let timer: number
    const refresh = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        if (busy.current || document.querySelector('dialog[open],.type-menu')) refresh()
        else scan.current()
      }, 250)
    }
    port.onMessage.addListener(refresh)
    port.onDisconnect.addListener(() => {
      void chrome.runtime.lastError
    })
    const storageChanged = (changes: Record<string, chrome.storage.StorageChange>) => {
      if (
        changes.siteGroups ||
        Object.keys(changes).some((key) => key.startsWith('rules:group:')) ||
        changes['custom:global'] ||
        changes['custom:' + origin] ||
        changes['rules:' + origin]
      )
        refresh()
    }
    chrome.storage.local.onChanged.addListener(storageChanged)
    return () => {
      window.clearTimeout(timer)
      chrome.storage.local.onChanged.removeListener(storageChanged)
      port.disconnect()
    }
  }, [panel, documentId, origin])
}
