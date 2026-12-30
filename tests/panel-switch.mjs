import assert from 'node:assert/strict'
import { testExtension } from './harness.mjs'

await testExtension(
  async ({
    page,
    worker,
    openPopup,
    click,
    attach,
    evaluate,
    wait,
    shot,
    findSurface,
    fill,
    rpc,
    input,
  }) => {
    await openPopup()
    await click('[title=Preferences]')
    await click('[data-mode=panel]')
    await wait(() => evaluate('!!document.querySelector(".open-panel")'))
    const pos = await evaluate(
      '(()=>{const r=document.querySelector(".open-panel").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()',
    )
    for (const type of ['mousePressed', 'mouseReleased'])
      await rpc('Input.dispatchMouseEvent', { type, ...pos, button: 'left', clickCount: 1 })
    await attach('sidepanel')
    await wait(() => evaluate('!!document.querySelector(".who")'))
    assert(!(await findSurface('popup')))
    const active = await worker.evaluate(async () => {
      const [tab] = await chrome.tabs.query({ currentWindow: true, active: true })
      return { tabId: tab.id, windowId: tab.windowId }
    })
    const scan = await evaluate(
      'chrome.runtime.sendMessage(' + JSON.stringify({ action: 'scan', panel: active }) + ')',
    )
    const oldRequest = {
      action: 'fill',
      form: scan.result.forms[0].id,
      panel: { ...active, documentId: scan.documentId, origin: scan.origin },
    }
    const stale = () => evaluate('chrome.runtime.sendMessage(' + JSON.stringify(oldRequest) + ')')
    await page.reload()
    await input('firstName').waitFor()
    await wait(() => evaluate('!!document.querySelector(".who")'))
    assert((await stale()).error)
    assert.equal(await input('firstName').inputValue(), '')
    await fill()
    assert(await input('firstName').inputValue())
    console.log('PASS open side panel now from popup and reject writes to a replaced document')
    await click('[title=Preferences]')
    await click('.filters button:last-child')
    await click('input[value="Minimal"]')
    await click('[title=Back]')
    for (const width of [310, 360, 440, 550]) {
      await rpc('Emulation.setDeviceMetricsOverride', {
        width,
        height: 740,
        deviceScaleFactor: 1,
        mobile: false,
      })
      await page.waitForTimeout(175)
      for (const selector of ['.popup', '.actions', '.filters', '.field', '.person', '.refillRow']) {
        const delta = await evaluate(
          '(()=>{const el=document.querySelector(' +
            JSON.stringify(selector) +
            ');return el.scrollWidth-el.clientWidth})()',
        )
        assert(delta <= 1, width + 'px, ' + selector + ' has ' + delta + 'px overflow')
      }
      await shot('panel-' + width)
    }
    await rpc('Emulation.clearDeviceMetricsOverride')
    console.log('PASS panel width checks from 310 to 550px')
  },
)
