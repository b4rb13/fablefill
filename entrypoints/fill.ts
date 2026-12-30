import { createRunner } from '../core/page'
import { defineUnlistedScript } from 'wxt/utils/define-unlisted-script'

declare global {
  interface Window {
    fablefill?: ReturnType<typeof createRunner>
  }
}

export default defineUnlistedScript(() => {
  if (window.fablefill) return
  window.fablefill = createRunner()
  chrome.runtime.onConnect.addListener((port) => {
    if (port.name !== 'watch-form' || port.sender?.url !== chrome.runtime.getURL('sidepanel.html'))
      return
    // Only observe while the panel is visible. Send a change signal without
    // forwarding the page's input values or DOM to the extension.
    const changed = () => port.postMessage('changed')
    const manual = (event: Event) => {
      if (event.isTrusted) changed()
    }
    const controls = 'input,select,textarea,button[type=button],option'
    const observer = new MutationObserver((records) => {
      if (
        records.some(
          (r) =>
            r.type === 'attributes' ||
            [...r.addedNodes, ...r.removedNodes].some(
              (node) =>
                node instanceof Element && (node.matches(controls) || node.querySelector(controls)),
            ),
        )
      )
        changed()
    })
    observer.observe(document, {
      subtree: true,
      childList: true,
      attributeFilter: ['hidden', 'disabled', 'aria-invalid', 'aria-checked', 'aria-pressed'],
    })
    document.addEventListener('input', manual, true)
    document.addEventListener('change', manual, true)
    port.onDisconnect.addListener(() => {
      observer.disconnect()
      document.removeEventListener('input', manual, true)
      document.removeEventListener('change', manual, true)
    })
  })
})
