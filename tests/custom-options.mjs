import assert from 'node:assert/strict'
import { testExtension } from './harness.mjs'

await testExtension(
  async ({
    page,
    openPopup,
    closePopup,
    click,
    fill,
    input,
    wait,
    evaluate,
    rpc,
    shot,
    worker,
    undo,
  }) => {
    await worker.evaluate(() =>
      chrome.storage.local.set({ appearance: { theme: 'Dark', style: 'Minimal' } }),
    )
    await page.setContent(`<form id="branches">
    <label>Branch<select name="branch"><option value="">Choose one</option><option>A-</option><option>A+</option></select></label>
    <fieldset><legend>Group</legend>
      <label><input type="radio" name="group" value="A-">First</label>
      <label><input type="radio" name="group" value="A+">Second</label>
    </fieldset>
    <label>Other<select name="other"><option value="">Choose one</option><option>A-</option></select></label>
    <label id="test-id">Tracking code<input name="code"></label>
    <fieldset role="radiogroup"><legend>Tier</legend>
      <button type="button" role="radio" aria-checked="false">A-</button>
      <button type="button" role="radio" aria-checked="false">A+</button>
    </fieldset>
  </form>`)
    await page
      .locator('button[role=radio]')
      .evaluateAll((els) =>
        els.forEach((el) => (el.onclick = () => el.setAttribute('aria-checked', 'true'))),
      )
    const open = async (label) => {
      await click('.picker[aria-label^="Type for ' + label + ' ·"]')
      await wait(() => evaluate('document.activeElement.matches(".type-query input")'))
    }
    const key = async (key, code) => {
      for (const type of ['keyDown', 'keyUp'])
        await rpc('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: code })
    }
    await openPopup()
    await open('Branch')
    await click('.type-meta button:last-child')
    await wait(() => evaluate('document.activeElement.name==="field-name"'))
    await key('Escape', 27)
    await wait(() => evaluate('!document.querySelector("dialog[open]")'))
    const focus = () => evaluate('document.activeElement.getAttribute("aria-label")')
    assert.match(String(await focus()), /^Type for Branch/)
    await open('Branch')
    await click('.type-meta button:last-child')
    await evaluate('document.querySelector("[name=field-value]").focus()')
    await rpc('Input.insertText', { text: 'A+' })
    await click('.custom-editor .primary')
    await wait(() => evaluate('!document.querySelector("dialog[open]")'))
    assert.match(String(await focus()), /^Type for Branch/)
    for (const label of ['Group', 'Other', 'Tracking code', 'Tier']) {
      await open(label)
      await rpc('Input.insertText', { text: 'branch' })
      assert.match(await evaluate('document.querySelector("[role=option]").dataset.kind'), /^custom\./)
      if (label === 'Group') await shot('custom-dark')
      await key('Enter', 13)
      await wait(() =>
        evaluate('!document.querySelector(".type-menu") && !document.querySelector("[aria-busy=true]")'),
      )
    }
    await fill()
    assert.equal(await input('branch').inputValue(), 'A+')
    assert.equal(await page.locator('[name=group]:checked').inputValue(), 'A+')
    assert.equal(await input('other').inputValue(), '')
    assert.equal(await input('code').inputValue(), 'A+')
    assert.equal(await page.locator('[role=radio][aria-checked=true]').textContent(), 'A+')
    await closePopup()
    // Reuse the same mapping key for a tax field after a framework change.
    await page.locator('#test-id').evaluate((el) => {
      el.firstChild.textContent = 'SSN'
      el.querySelector('input').value = ''
    })
    await openPopup()
    assert.equal(
      await evaluate('document.querySelector(".picker[aria-label^=\\"Type for SSN\\"]").textContent'),
      'Test SSN',
    )
    await click('[title="Fill SSN"]')
    assert.notEqual(await input('code').inputValue(), 'A+')
    await undo()
    assert.equal(await input('code').inputValue(), '')
    console.log(
      'PASS custom keyboard focus, native and ARIA options, punctuation, and rechecking a changed field',
    )
  },
)
