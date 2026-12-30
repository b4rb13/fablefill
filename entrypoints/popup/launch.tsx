import React, { useEffect, useState } from 'react'
import { AppWindow, PanelRight } from 'lucide-react'
import type { LaunchMode } from '../../core/model'

export const inPanel = document.documentElement.classList.contains('panel')

export function LaunchPreference() {
  const [mode, setMode] = useState<LaunchMode>()
  const [windowId, setWindowId] = useState<number>()
  const [error, fail] = useState('')
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    const refresh = () =>
      chrome.storage.local
        .get('launchMode')
        .then(({ launchMode }) => setMode(launchMode === 'panel' ? 'panel' : 'popup'))
    void refresh()
    void chrome.windows.getCurrent().then((w) => setWindowId(w.id))
    const changed = (changes: Record<string, chrome.storage.StorageChange>) => {
      if (changes.launchMode) void refresh()
    }
    chrome.storage.local.onChanged.addListener(changed)
    return () => chrome.storage.local.onChanged.removeListener(changed)
  }, [])
  async function choose(next: LaunchMode) {
    if (next === mode || saving) return
    setSaving(true)
    fail('')
    try {
      const response = await chrome.runtime.sendMessage({ action: 'launch', mode: next })
      if (!response?.mode) throw new Error()
      setMode(response.mode)
    } catch {
      fail('Unable to save this preference. Please try again.')
    } finally {
      setSaving(false)
    }
  }
  const supported = typeof chrome.sidePanel?.open === 'function'
  return (
    <section className="launch">
      <h2>Open Fablefill in</h2>
      <div className="custom-modes" role="group" aria-label="Open Fablefill in">
        <button
          type="button"
          data-mode="popup"
          aria-pressed={mode === 'popup'}
          disabled={!mode || saving}
          onClick={() => choose('popup')}
        >
          <AppWindow size={15} />
          Popup
        </button>
        <button
          type="button"
          data-mode="panel"
          aria-pressed={mode === 'panel'}
          disabled={!mode || saving || !supported}
          onClick={() => choose('panel')}
        >
          <PanelRight size={15} />
          Side panel
        </button>
      </div>
      {error ? (
        <p className="warn" role="alert">
          {error}
        </p>
      ) : !supported ? (
        <p>Side panels require Chrome 116 or later.</p>
      ) : (
        <p>
          {mode === 'panel'
            ? 'Keep the form visible while you fill.'
            : 'Click the toolbar icon to open a floating popup.'}
          {mode === 'panel' && !inPanel && windowId !== undefined && (
            <>
              {' '}
              <button
                type="button"
                className="accent open-panel"
                onClick={() => {
                  chrome.sidePanel
                    .open({ windowId })
                    .then(() => window.close())
                    .catch(() => fail('Click Fablefill in the toolbar to open the side panel.'))
                }}
              >
                Open side panel now
              </button>
            </>
          )}
          {mode === 'popup' &&
            inPanel &&
            windowId !== undefined &&
            typeof chrome.sidePanel?.close === 'function' && (
              <>
                {' '}
                <button
                  type="button"
                  className="accent close-panel"
                  onClick={() => {
                    chrome.sidePanel
                      .close({ windowId })
                      .catch(() => fail('Use the close button at the top of the side panel.'))
                  }}
                >
                  Close side panel
                </button>
              </>
            )}
        </p>
      )}
    </section>
  )
}
