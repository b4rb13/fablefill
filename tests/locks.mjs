import assert from 'node:assert/strict'
import { testExtension } from './harness.mjs'

await testExtension(
  async ({
    page,
    site,
    openPopup,
    closePopup,
    fill,
    undo,
    click,
    change,
    evaluate,
    shot,
    body,
    wait,
    rpc,
  }) => {
    const countLocks = () => evaluate('document.querySelectorAll(".lock[aria-pressed=true]").length')
    const active = () => evaluate('chrome.runtime.sendMessage({action:"scan"}).then(s=>s.profile)')
    const visa = page.locator('#citizenship-visa')
    const type = page.locator('#visa_type')
    const checkVisa = async () => {
      assert.equal(await visa.getAttribute('aria-checked'), 'true')
      assert.equal(await type.innerText(), 'H-1B')
      assert.equal(await countLocks(), 2)
    }
    const overwrite = '.refillRow label:first-child input'
    const auto = '.autoRefill input'
    const next = '[title="New person"]'
    await page.goto(site + '#widgets')
    await page.getByRole('button', { name: /Citizenship/ }).click()
    await visa.click()
    await openPopup()
    await fill()
    assert.equal(await type.innerText(), 'H-1B')
    assert.equal(await countLocks(), 0)
    const visaLock = () =>
      evaluate(`(()=>{
      const lock = document.querySelector('.lock[aria-label="Lock Visa Type"]')
      return [lock.ariaLabel,lock.ariaPressed]
    })()`)
    assert.deepEqual(await visaLock(), ['Lock Visa Type', 'false'])
    await click('[title^="Lock Are you a citizen"]')
    await click('[title="Lock Visa Type"]')
    assert.deepEqual(await visaLock(), ['Lock Visa Type', 'true'])
    await checkVisa()
    await click('.site-options summary')
    await change('.answer select', 'Yes')
    await click('.site-options summary')
    await click(overwrite)
    assert.match(await body(), /Refill unlocked/)
    await click('.refill')
    await checkVisa()
    await click(auto)
    const first = await active()
    await click(next)
    assert.notEqual((await active()).id, first.id)
    await checkVisa()
    await click('[title="Scan again"]')
    await checkVisa()
    await closePopup()
    await openPopup()
    await checkVisa()
    assert.equal(await evaluate('document.querySelector(".refillRow input").checked'), false)
    await click(overwrite)
    await page.waitForTimeout(200)
    await shot('locked-citizenship')
    await click('[data-filter=locked]')
    await checkVisa()
    assert.equal(await evaluate('document.querySelectorAll(".field").length'), 2)
    assert(
      await evaluate(
        '[...document.querySelectorAll(".field .fill-one,.field .picker")].every(el=>el.disabled)',
      ),
    )
    await shot('only-locked')
    await click('[title="Unlock Visa Type"]')
    await click('[title^="Unlock Are you a citizen"]')
    assert.equal(await countLocks(), 0)
    await click('[data-filter=all]')
    await click('.refill')
    assert.equal(await page.locator('#citizenship-us_citizen').getAttribute('aria-checked'), 'true')
    assert.equal(await type.count(), 0)
    await closePopup()
    console.log(
      'PASS manual citizenship, generated visa, explicit and automatic replacement, lock filter, unlock, popup reopen',
    )

    // Lock the extension's own generated answer with no other eligible fields.
    await openPopup()
    await click('[title^="Lock Are you a citizen"]')
    await click('.site-options summary')
    await change('.answer select', 'No')
    assert(
      await evaluate(
        'document.querySelector(".refill").disabled && document.querySelector(".actions .primary").disabled',
      ),
    )
    await click(next)
    assert.equal(await page.locator('#citizenship-us_citizen').getAttribute('aria-checked'), 'true')
    await click('[title^="Unlock Are you a citizen"]')
    await click('.refill')
    assert.equal(await page.locator('#citizenship-green_card').getAttribute('aria-checked'), 'true')
    await closePopup()
    console.log('PASS generated citizenship, all fields locked, then unlocked')
    await page.goto(site)
    await page.setContent(`<form id="one" aria-label="Applicant">
    <label>Email<input type="email" name="email"></label>
    <label>Confirm email<input type="email" name="confirmEmail"></label>
    <label>Phone<input type="tel" name="phone"></label>
    <label>First name<input name="firstName"></label>
    <label>State<select name="state"><option>WA</option><option>CA</option></select></label>
    <label>City<input name="city"></label>
    <label>Badge<input type="email" name="badge"></label>
    <label>Badge<input type="email" name="badge"></label>
  </form>
  <form id="two" aria-label="Other"><label>Email<input type="email" name="email"></label></form>`)
    const value = (name) =>
      page
        .locator('#one [name=' + name + ']')
        .first()
        .inputValue()
    await openPopup()
    await click(auto)
    await click('[title="Lock Phone"]')
    await click('[title="Lock Badge"]')
    await click('[title="Lock State"]')
    await fill()
    const original = await active()
    assert.equal(await value('email'), original.email)
    assert.equal(await value('confirmEmail'), original.email)
    assert.equal(await value('phone'), '')
    assert.equal(await value('badge'), '')
    assert.equal(await page.locator('input[name=badge]').nth(1).inputValue(), original.email)
    await click('[title="Lock Email"]')
    await undo()
    assert.equal(await value('email'), original.email)
    assert.equal(await value('confirmEmail'), '')
    await click('[title="Scan again"]')
    assert.equal(await countLocks(), 4)
    await click(overwrite)
    await click(next)
    await click('.refill')
    assert.equal(await value('email'), original.email)
    assert.equal(await value('confirmEmail'), original.email)
    assert.equal(await value('phone'), '')
    assert.equal(await value('badge'), '')
    assert.equal(await value('firstName'), (await active()).first)
    assert.equal(await value('state'), 'WA')
    assert.equal(await value('city'), 'Seattle')
    assert.equal(await page.locator('#two input').inputValue(), '')
    await click('[title="Unlock Email"]')
    await click('[title="Lock Confirm email"]')
    await click('.refill')
    assert.equal(await value('email'), original.email)
    assert.equal(await value('confirmEmail'), original.email)
    assert.equal(await page.locator('input[name=badge]').nth(1).inputValue(), (await active()).email)
    assert.equal(
      await evaluate(`(async()=>{
    const state=await chrome.runtime.sendMessage({action:'scan'})
    const form=state.result.forms[0]
    const field=form.fields.find(f=>f.label==='Phone')
    const res=await chrome.runtime.sendMessage({action:'one',form:form.id,field:field.id,kind:'phone'})
    return res.result.changed
  })()`),
      0,
    )
    assert.equal(await value('phone'), '')
    const other = await evaluate(
      'document.querySelector("[aria-label=\'Target form\'] option:last-child").value',
    )
    await change('select[aria-label="Target form"]', other)
    assert.equal(await countLocks(), 0)
    await fill()
    assert.equal(await page.locator('#two input').inputValue(), (await active()).email)
    await closePopup()
    await page.locator('[name=phone]').focus()
    await openPopup()
    await evaluate("chrome.runtime.sendMessage({action:'focused',kind:'phone'})")
    assert.equal(await value('phone'), '')
    await closePopup()
    // Replace a uniquely identified node, the way frameworks rebuild dependent controls.
    await page.locator('[name=phone]').evaluate((el) => el.replaceWith(el.cloneNode()))
    await openPopup()
    assert.equal(await countLocks(), 4)
    await click('[title="Unlock Phone"]')
    await fill()
    assert(await value('phone'))
    await click('[title="Lock Phone"]')
    await closePopup()
    await page.locator('[name=phone]').evaluate((el) => el.setAttribute('aria-invalid', 'true'))
    const invalidPhone = await value('phone')
    await openPopup()
    await click(next)
    await click(overwrite)
    await click('.refill')
    assert.equal(await value('phone'), invalidPhone)
    assert(await evaluate('document.querySelector(".actions .primary").disabled'))
    await click('[title="Unlock Phone"]')
    assert.match(await body(), /Fix fields/)
    await closePopup()
    await page.reload()
    await page.getByLabel('First name').waitFor()
    await openPopup()
    assert.equal(await countLocks(), 0)
    console.log(
      'PASS locked blanks, duplicate names, matching confirmation, locked generated value during undo, one-field and focused commands, form and document scope',
    )

    // Drive a real popup button via mouse, then undo the lock by keyboard.
    const pointer = async (selector) => {
      const pos = await evaluate(
        `(()=>{const e=document.querySelector(${JSON.stringify(selector)}); e.scrollIntoView({block:'center'}); const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`,
      )
      for (const type of ['mousePressed', 'mouseReleased'])
        await rpc('Input.dispatchMouseEvent', { type, ...pos, button: 'left', clickCount: 1 })
    }
    await pointer('.lock')
    await wait(async () => (await countLocks()) === 1)
    await wait(() => evaluate('document.querySelector(".popup").ariaBusy==="false"'))
    assert(await evaluate('document.activeElement.matches(".lock")'))
    for (const type of ['keyDown', 'keyUp'])
      await rpc('Input.dispatchKeyEvent', { type, key: ' ', code: 'Space', windowsVirtualKeyCode: 32 })
    await wait(async () => (await countLocks()) === 0)
    assert.equal(
      await evaluate('getComputedStyle(document.activeElement).outlineColor'),
      'rgb(44, 82, 223)',
    )
    assert(await evaluate('document.activeElement.matches(".lock:focus-visible")'))
    await shot('lock-keyboard')
    const catalogSize = () => evaluate('document.querySelectorAll(".type-results [role=option]").length')
    assert.equal(await catalogSize(), 0)
    await evaluate('document.querySelector(".picker").focus()')
    for (const type of ['keyDown', 'keyUp'])
      await rpc('Input.dispatchKeyEvent', {
        type,
        key: 'ArrowDown',
        code: 'ArrowDown',
        windowsVirtualKeyCode: 40,
      })
    await wait(async () => (await catalogSize()) > 100)
    for (const type of ['keyDown', 'keyUp'])
      await rpc('Input.dispatchKeyEvent', {
        type,
        key: 'Escape',
        code: 'Escape',
        windowsVirtualKeyCode: 27,
      })
    await wait(async () => (await catalogSize()) === 0)
    await pointer('.field .picker')
    await wait(async () => (await catalogSize()) > 100)
    console.log('PASS mouse and keyboard lock, lazy field menus')
  },
  '1440x960',
)
