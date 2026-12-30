import assert from 'node:assert/strict'
import { testExtension } from './harness.mjs'

await testExtension(
  async ({
    page,
    site,
    worker,
    openPopup,
    closePopup,
    click,
    triggerAction,
    attach,
    body,
    evaluate,
    wait,
    shot,
    findSurface,
    fill,
    undo,
    input,
    rpc,
  }) => {
    const popup = () => worker.evaluate(() => chrome.action.getPopup({}))
    const session = () =>
      worker.evaluate(async () => Object.values(await chrome.storage.session.get(null))[0]?.profile.id)
    const ready = () =>
      wait(() =>
        evaluate('!!document.querySelector(".who") && !!document.querySelector("[aria-busy=false]")'),
      )
    const has = async (selector) =>
      wait(() => evaluate('!!document.querySelector(' + JSON.stringify(selector) + ')'))
    const bounds = async () =>
      evaluate(
        '(()=>{const popup=document.querySelector(".popup");return {width:innerWidth,height:innerHeight,content:popup.offsetHeight,overflow:popup.scrollWidth-innerWidth}})()',
      )
    const checkWidth = async () => {
      const size = await bounds()
      assert.equal(size.overflow, 0, JSON.stringify(size))
      assert.equal(size.content, size.height)
      assert(
        await evaluate(
          '[...document.querySelectorAll("button,select,.picker,.custom-library")].filter(el=>el.offsetWidth).every(el=>el.getBoundingClientRect().right<=innerWidth+1)',
        ),
        await body(),
      )
    }
    await openPopup()
    assert.match(await popup(), /popup.html$/)
    const person = await session()
    await click('[title=Preferences]')
    await click('[data-mode=panel]')
    await has('.open-panel')
    assert.equal(await popup(), '')
    assert.equal(await session(), person)
    await shot('panel-preference')
    await closePopup()
    await triggerAction()
    await attach('sidepanel')
    await ready()
    assert.equal(await session(), person)
    assert.equal(
      await worker.evaluate(
        async () => (await chrome.runtime.getContexts({ contextTypes: ['SIDE_PANEL'] })).length,
      ),
      1,
    )
    await checkWidth()
    await fill()
    await shot('panel-filled')
    assert(await input('firstName').inputValue())
    await undo()
    assert.equal(await input('firstName').inputValue(), '')
    await click('[title="Go to First name"]')
    assert(await findSurface('sidepanel'))
    await input('firstName').fill('Manual')
    await has('[title="Replace First name"]')
    await fill()
    assert.equal(await input('firstName').inputValue(), 'Manual')
    await click('.refillRow input')
    await click('[title="Lock Last name"]')
    const before = await input('lastName').inputValue()
    await click('[title="New person"]')
    await click('.refill')
    assert.equal(await input('lastName').inputValue(), before)
    assert.notEqual(await input('firstName').inputValue(), 'Manual')
    console.log(
      'PASS native Chrome side panel, save mode, same person, single-field locate, live edits, locks, fill and undo',
    )
    const other = await page.context().newPage()
    await other.route('https://panel.example/**', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<form><label>Alternate email<input name="email" type="email"></label></form>',
      }),
    )
    await other.goto('https://panel.example/one')
    await other.bringToFront()
    await has('.disconnected')
    await shot('panel-connect')
    assert.equal(await other.locator('input').inputValue(), '')
    await triggerAction(other)
    await ready()
    await has('[title="Fill Alternate email"]')
    assert.equal(await evaluate('document.querySelector(".refillRow input").checked'), false)
    assert.equal(await evaluate('document.querySelectorAll(".lock[aria-pressed=true]").length'), 0)
    await fill()
    assert(await other.locator('input').inputValue())
    await other.goto('https://panel.example/two')
    await has('[title="Fill Alternate email"]')
    await other.evaluate(() => {
      const label = document.createElement('label')
      label.textContent = 'City'
      label.append(document.createElement('input'))
      document.querySelector('form').append(label)
    })
    await has('[title="Fill City"]')
    await page.bringToFront()
    await has('[title="Unlock Last name"]')
    assert.equal(await evaluate('document.querySelector(".refillRow input").checked'), false)
    await page.reload()
    await has('[title="Fill First name"]')
    assert.equal(await evaluate('document.querySelectorAll(".lock[aria-pressed=true]").length'), 0)
    console.log(
      'PASS activeTab reconnect, per-tab state, navigation, live dynamic controls and safe reset of manual replace',
    )
    await page.goto(site + '#custom')
    await has('.picker[aria-label^="Type for Tenant ID"]')
    await click('.picker[aria-label^="Type for Tenant ID"]')
    await click('.type-meta button:last-child')
    await click('.custom-modes button:last-child')
    await click('.field-scope input')
    await evaluate('document.querySelector("[name=field-value]").focus()')
    await rpc('Input.insertText', { text: 'tenant-###' })
    await page.waitForTimeout(180)
    await shot('panel-custom')
    await checkWidth()
    await click('.custom-editor .primary')
    await click('[title=Preferences]')
    await checkWidth()
    await shot('panel-general')
    await click('.filters button:nth-child(2)')
    await checkWidth()
    await click('.filters button:last-child')
    await checkWidth()
    await click('input[value="Dusk"]')
    await click('input[value="Rounded"]')
    await shot('panel-appearance')
    await click('[title=Back]')
    await checkWidth()
    await shot('panel-rounded')
    await page.goto(site + '#brokerage')
    await has('summary')
    assert.equal(await evaluate('document.querySelector(".popup").dataset.theme'), 'Dusk')
    await click('.site-options summary')
    await checkWidth()
    await shot('panel-brokerage')
    await click('[title=Preferences]')
    await click('[data-mode=popup]')
    await wait(async () => !!(await popup()))
    await has('.close-panel')
    await evaluate('document.querySelector(".close-panel").click()')
    await wait(async () => !(await findSurface('sidepanel')))
    await openPopup()
    assert.equal(await evaluate('document.querySelector(".popup").dataset.theme'), 'Dusk')
    console.log('PASS custom editor, responsive appearance and switching back to popup')
  },
  '1440x960',
)
