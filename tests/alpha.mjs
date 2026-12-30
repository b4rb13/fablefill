import { testExtension } from './harness.mjs'
import assert from 'node:assert/strict'
await testExtension(
  async ({
    page,
    openPopup,
    closePopup,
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
    change,
    chooseType,
  }) => {
    const check = async (slug) => {
      const mistakes = await page.locator('.rules li:not(.ok)').allTextContents()
      if (mistakes.length) console.error(slug, mistakes, await body())
      assert.deepEqual(mistakes, [])
      console.log('PASS ' + slug)
    }
    await openPopup()
    await shot('popup')
    const name = () => evaluate('document.querySelector(".who strong").textContent')
    const person = await name()
    await click('[title="Save person"]')
    await click('[title="New person"]')
    await click('[title="Saved people"]')
    await click('.saved button')
    assert.equal(await name(), person)
    await fill()
    await check('signup')
    const email = await input('email').inputValue()
    assert.equal(await input('password').inputValue(), await input('confirmPassword').inputValue())
    await undo()
    assert.equal(await input('email').inputValue(), '')
    await fill()
    await closePopup()
    await page.getByRole('button', { name: 'Validate form' }).click()
    await page.getByText('All checks passed').waitFor()
    await page.screenshot({ path: out + '/success.png', fullPage: true })
    await input('firstName').fill('Human edit')
    await openPopup()
    await click('[title="New person"]')
    await click('.refill')
    assert.notEqual(await input('email').inputValue(), email)
    assert.equal(await input('firstName').inputValue(), 'Human edit')
    await undo()
    assert.equal(await input('email').inputValue(), email)
    await click('[title="Saved people"]')
    await click('.saved button')
    await undo()
    assert.equal(await input('firstName').inputValue(), 'Human edit')
    for (const slug of ['personal', 'employment', 'address']) {
      await go(slug)
      await fill()
      await check(slug)
      await undo()
      assert.deepEqual(await page.locator('.rules .ok').allTextContents(), [], slug + ' undo')
    }
    await go('uploads')
    await fill()
    assert.equal(await input('avatar').evaluate((el) => el.files.length), 0)
    await click('.site-options summary')
    await click('[data-option=files]')
    await fill()
    await page.locator('.file img').waitFor()
    await check('uploads')
    await undo()
    assert.equal(await input('avatar').evaluate((el) => el.files.length), 0)
    await go('payments')
    await fill()
    assert.equal(await input('ssn').inputValue(), '000-00-0000')
    assert.equal(await input('ssnLast4').inputValue(), '0000')
    assert.equal(await input('cardNumber').inputValue(), '')
    await click('.site-options summary')
    await click('[data-option=sandbox]')
    await fill()
    await check('payments')
    await go('constraints')
    await fill()
    assert.equal(await input('email').inputValue(), 'existing@example.com')
    assert.equal(await input('otp').inputValue(), '')
    assert.equal(await input('consent').isChecked(), false)
    await page.waitForTimeout(150)
    await shot('mapping')
    assert(
      await evaluate(
        "document.querySelector('footer').getBoundingClientRect().bottom <= innerHeight + 1",
      ),
      'Keep popup footer visible',
    )
    await chooseType('Reference token', 'uuid')
    await click('[title="Fill Reference token"]')
    assert.equal((await input('ref').inputValue()).length, 36)
    await closePopup()
    await page.getByText('Reset', { exact: true }).click()
    await openPopup()
    await fill()
    await closePopup()
    await input('otp').fill('123456')
    await input('consent').check()
    await check('constraints with persisted rule and manual controls')
    await go('onboarding')
    for (let i = 1; i <= 3; i++) {
      await fill()
      await check('onboarding ' + i)
      await closePopup()
      if (i === 3) {
        assert.equal(await input('email').inputValue(), email)
        break
      }
      await page.getByText('Continue').click()
      await page.waitForURL('**/?step=' + (i + 1) + '#onboarding')
      await page.locator('form').waitFor()
      await openPopup()
    }
    await go('personal')
    await click('[title=Preferences]')
    await change('.pair select:nth-of-type(1)', 'Female')
    await change('.pair label:last-child select', 'Turns 21')
    await click('.prefs .primary')
    await fill()
    assert.equal(await input('birthDate').inputValue(), await input('birthDate').getAttribute('max'))
    await check('age boundary')
    await closePopup()
    // Plain HTML outside the React harness: one target among two forms, a
    // split birthday, native constraints, protected inputs, and an inline mask.
    await page.goto(site)
    await page.setContent(`<form aria-label="Login"><input name="email"><input name="password" type="password" autocomplete="current-password"></form>
    <form aria-label="Test form">
      <input name="a" autocomplete="bday-month" pattern="[0-9]{2}">
      <input name="b" autocomplete="bday-day" pattern="[0-9]{2}">
      <input name="c" autocomplete="bday-year" pattern="[0-9]{4}">
      <input name="trial" data-fake="person.birthday" placeholder="DD/MM/YYYY">
      <input name="phone" type="tel" oninput="this.setCustomValidity(this.value.includes('-')?'':'Use a mask')">
      <input name="read" readonly autocomplete="email">
      <input name="email" disabled>
      <input name="hidden" type="hidden" autocomplete="email">
      <input name="bad" type="email" maxlength="4">
      <input name="plan" type="number" min="1.25" step="0.5" max="3.4">
    </form>`)
    await openPopup()
    await fill()
    const get = (n) => input(n).inputValue()
    assert.equal(await get('trial'), [await get('b'), await get('a'), await get('c')].join('/'))
    assert.equal(await get('plan'), '3.25')
    assert.match(await get('phone'), /^\(\d{3}\) \d{3}-\d{4}$/)
    assert.match(await body(), /to review/)
    for (const n of ['read', 'hidden', 'bad', 'password']) assert.equal(await get(n), '')
    assert.deepEqual(await input('email').evaluateAll((els) => els.map((el) => el.value)), ['', ''])
    await closePopup()
    console.log('PASS native constraints, mask retries, protected inputs and multiple forms')
    // Legacy widgets often contain opaque values, repeating input names and prefilled controls.
    await page.setContent(`<form>
    <label>Annual salary<input type="number" value="252000" name="income"></label>
    <label>Monthly pay<input type="number" name="pay"></label>
    <label>Annual income range<select name="bracket">
      <option value="">Choose</option><option value="x">Under $250k</option><option value="y">$250k+</option>
    </select></label>
    <input name="area" autocomplete="tel-area-code" maxlength="3">
    <input name="prefix" autocomplete="tel-local-prefix" maxlength="3">
    <input name="suffix" autocomplete="tel-local-suffix" maxlength="4">
    <input name="complete" autocomplete="tel-national">
    <input name="first" autocomplete="section-home given-name">
    <input name="first" autocomplete="section-trusted given-name">
    <fieldset>
      <legend>Are you an insider?</legend>
      <label><input type="radio" name="q" value="later">Prefer to skip</label>
      <label><input type="radio" name="q" value="yes">Yes, I am</label>
      <label><input type="radio" name="q" value="no">No</label>
    </fieldset>
    <select name="q2"><option value="">Choose</option><option value="yes">Yes, I am</option><option value="no">No, I am not</option></select>
  </form>`)
    await openPopup()
    await fill()
    const actual = {
      salary: await get('income'),
      monthly: await get('pay'),
      band: await get('bracket'),
      phone: [await get('area'), await get('prefix'), await get('suffix')].join(''),
      repeatedName: new Set(await input('first').evaluateAll((els) => els.map((el) => el.value))).size,
      answered: await page.locator('input[name=q]:checked').count(),
      answer2: await get('q2'),
    }
    assert.deepEqual(actual, {
      salary: '252000',
      monthly: '21000',
      band: 'y',
      phone: await get('complete'),
      repeatedName: 2,
      answered: 0,
      answer2: '',
    })
    await closePopup()
    console.log('PASS prefilled income, split telephone, repeated sections and non-binary declarations')
    await page.goto(site + '?test=responsive')
    for (const width of [390, 820, 1360]) {
      await page.setViewportSize({ width, height: 850 })
      await page.goto(site + '#signup')
      await page.locator('[name=username]').waitFor()
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.screenshot({ path: out + '/playground-' + width + '.png', fullPage: true })
      if (width === 390) {
        await page.locator('.switcher').click()
        await page.getByRole('link', { name: 'File uploads' }).click()
        await page.locator('[name=avatar]').waitFor()
      }
    }
  },
)
