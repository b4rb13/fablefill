import { chromium } from 'playwright'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'

const root = resolve(process.env.FABLEFILL_BUILD || 'dist/chrome-mv3')
const site = 'http://127.0.0.1:5173/'
const out = 'test-results'
await mkdir(out, { recursive: true })
export async function testExtension(test, screen) {
  const ctx = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: true,
    viewport: { width: 1360, height: 930 },
    args: [
      ...(screen ? ['--screen-info={' + screen + '}', '--window-size=' + screen.replace('x', ',')] : []),
      '--enable-unsafe-extension-debugging',
      '--disable-extensions-except=' + root,
      '--load-extension=' + root,
    ],
  })
  ctx.setDefaultTimeout(10000)
  try {
    const worker = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent('serviceworker'))
    const id = new URL(worker.url()).host
    console.log(
      'Registered keys:',
      await worker.evaluate(async () =>
        (await chrome.commands.getAll()).filter((c) => c.shortcut).map((c) => c.shortcut),
      ),
    )
    const page = ctx.pages()[0]
    const crashes = []
    page.on('pageerror', (e) => crashes.push(e.message))
    await page.goto(site)
    await page.getByLabel('First name').waitFor()
    await page.screenshot({ path: out + '/playground.png', fullPage: true })
    // The native action popup isn't a normal Playwright page. Attach to the
    // popup target in this disposable browser, keeping activeTab unchanged.
    const browserCdp = await ctx.browser().newBrowserCDPSession()
    const targets = await browserCdp.send('Target.getTargets', { filter: [{ type: 'tab' }] })
    const tab = targets.targetInfos.find((t) => t.url.startsWith(site)) ?? targets.targetInfos[0]
    let sessionId
    async function wait(check) {
      for (let i = 0; i < 180; i++) {
        const result = await check()
        if (result) return result
        await page.waitForTimeout(55)
      }
      throw Error('Timed out waiting for ' + check.toString())
    }
    const findSurface = async (name) =>
      (await browserCdp.send('Target.getTargets')).targetInfos.find((t) =>
        t.url.endsWith('/' + name + '.html'),
      )
    const findPopup = () => findSurface('popup')
    async function triggerAction(other) {
      const target = other
        ? (await browserCdp.send('Target.getTargets', { filter: [{ type: 'tab' }] })).targetInfos.find(
            (t) => t.url === other.url(),
          )
        : tab
      assert(target, 'Tab not found')
      await browserCdp.send('Extensions.triggerAction', { id, targetId: target.targetId })
    }
    async function attach(name) {
      const popup = await wait(() => findSurface(name))
      sessionId = (await browserCdp.send('Target.attachToTarget', { targetId: popup.targetId }))
        .sessionId
    }
    async function openPopup(other) {
      await triggerAction(other)
      await attach('popup')
      await wait(() => evaluate('!!document.querySelector(".who, [role=alert]")'))
      if (await evaluate('!!document.querySelector("[role=alert]")')) throw Error(await body())
    }
    const waitClosed = () => wait(async () => !(await findPopup()))
    async function closePopup() {
      const popup = await findPopup()
      if (popup) await browserCdp.send('Target.closeTarget', { targetId: popup.targetId })
      await waitClosed()
    }
    let sequence = 0
    const rpc = (method, params = {}) =>
      new Promise((res, rej) => {
        const id = ++sequence
        function listener(ev) {
          if (ev.sessionId !== sessionId) return
          const data = JSON.parse(ev.message)
          if (data.id !== id) return
          browserCdp.off('Target.receivedMessageFromTarget', listener)
          if (data.error) rej(new Error(data.error.message))
          else res(data.result)
        }
        browserCdp.on('Target.receivedMessageFromTarget', listener)
        browserCdp
          .send('Target.sendMessageToTarget', {
            sessionId,
            message: JSON.stringify({ method, params, id }),
          })
          .catch(rej)
      })
    const evaluate = async (expression) => {
      const v = await rpc('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
      if (v.exceptionDetails) throw Error(v.exceptionDetails.exception.description)
      return v.result.value
    }
    const body = () => evaluate('document.body.innerText')
    const ready = () => wait(() => evaluate('!!document.querySelector("[aria-busy=false]")'))
    async function click(selector) {
      const el = 'document.querySelector(' + JSON.stringify(selector) + ')'
      const ok = await evaluate('!!' + el + ' && !' + el + '.disabled')
      assert(ok, selector + ' not enabled\n' + (await body()))
      await evaluate(el + '.click()')
      await page.waitForTimeout(40)
      await ready()
    }
    async function change(selector, value) {
      const el = 'document.querySelector(' + JSON.stringify(selector) + ')'
      await evaluate(el + '.focus()')
      await wait(() => evaluate(`Array.from(${el}.options).some(o=>o.value===${JSON.stringify(value)})`))
      await evaluate(
        el +
          '.value=' +
          JSON.stringify(value) +
          ';' +
          el +
          '.dispatchEvent(new Event("change",{bubbles:true}))',
      )
      await page.waitForTimeout(30)
      await ready()
    }
    async function chooseType(label, kind) {
      const picker = '.picker[aria-label^="Type for ' + label + ' ·"]'
      await evaluate(
        'document.querySelector(' + JSON.stringify(picker) + ').scrollIntoView({block:"nearest"})',
      )
      await click(picker)
      await wait(() => evaluate('document.activeElement.matches(".type-query input")'))
      await rpc('Input.insertText', { text: kind })
      await click('[role="option"][data-kind="' + kind + '"]')
    }
    const fill = () => click('.actions .primary')
    const undo = () => click('[title="Undo last fill"]')
    const input = (n) => page.locator('[name="' + n + '"]')
    const shot = async (name) => {
      const { data } = await rpc('Page.captureScreenshot')
      await writeFile(out + '/' + name + '.png', Buffer.from(data, 'base64'))
    }
    async function go(slug) {
      await closePopup()
      await page.goto(site + '#' + slug)
      await page.locator('nav a[aria-current][href="/#' + slug + '"]').waitFor()
      await openPopup()
    }

    await test({
      page,
      openPopup,
      closePopup,
      waitClosed,
      site,
      out,
      body,
      evaluate,
      go,
      click,
      fill,
      undo,
      input,
      shot,
      rpc,
      change,
      chooseType,
      wait,
      worker,
      triggerAction,
      attach,
      findSurface,
    })
    assert.deepEqual(crashes, [])
  } finally {
    await ctx.close()
  }
}
