import assert from 'node:assert/strict'
import { testExtension } from './harness.mjs'

await testExtension(
  async ({
    page,
    go,
    fill,
    click,
    change,
    chooseType,
    evaluate,
    openPopup,
    closePopup,
    body,
    shot,
    out,
    undo,
    worker,
  }) => {
    const primary = () => evaluate('document.querySelector(".actions .primary").innerText')
    const assertStep = async () => {
      const text = await page.locator('.widgets [role=status]').innerText()
      if (!/^(\d+) \/ \1 valid$/.test(text)) {
        console.error(await body(), await page.locator('form').innerText())
        await page.screenshot({ path: out + '/widget-fail.png' })
        assert.fail(text)
      }
    }
    const next = async () => {
      await assertStep()
      await closePopup()
      await page.getByRole('button', { name: 'Continue', exact: true }).click()
      await openPopup()
    }
    await go('widgets')
    const profile = async () =>
      worker.evaluate(
        async () =>
          Object.entries(await chrome.storage.session.get()).find(([key]) => key.startsWith('tab:'))[1]
            .profile,
      )
    const person = await profile()
    await fill()
    assert.equal(await page.locator('#tax_id').inputValue(), '000-00-0000')
    assert.match(await primary(), /Fix fields/)
    await click('.site-options summary')
    await change('select[aria-label="Test ID"]', 'reserved')
    await fill()
    assert.equal(await page.locator('#tax_id').inputValue(), '999123456')
    await assertStep()
    const [y, m, d] = person.birth.split('-')
    assert.equal(await page.locator('#date_of_birth').innerText(), m + '/' + d + '/' + y)
    await undo()
    assert.equal(await page.locator('#tax_id').inputValue(), '000-00-0000')
    await undo()
    assert.equal(await page.locator('#date_of_birth').innerText(), 'Select date of birth')
    await fill()
    console.log('PASS masked SSN fixture retry, exact calendar selection, undo')
    await next()
    const phone = () => page.locator('#phone_number').inputValue()
    await fill()
    await assertStep()
    assert.equal(await phone(), '+1' + person.phone)
    assert.equal(await page.locator('#state').innerText(), person.stateName + ' (' + person.state + ')')
    await chooseType('Phone Number', 'phoneDigits')
    assert.match(await primary(), /Apply Phone/)
    await fill()
    assert.equal(await phone(), person.phone)
    assert.match(await primary(), /Fix fields/)
    await chooseType('Phone Number', 'international')
    await click('[title="Scan again"]')
    assert.match(await primary(), /Apply Phone/)
    await shot('apply-phone')
    await fill()
    assert.equal(await phone(), '+1' + person.phone)
    await undo()
    assert.equal(await phone(), person.phone)
    await fill()
    assert.equal(await phone(), '+1' + person.phone)
    await chooseType('Phone Number', 'phone')
    await fill()
    console.log('PASS +1 hint, remapping a nonempty invalid value, rescan, repair and undo')
    await next()
    await fill()
    await assertStep()
    assert.equal(await page.locator('#country_of_citizenship').innerText(), 'Canada')
    await closePopup()
    await page.locator('#citizenship-visa').click()
    await openPopup()
    await fill()
    await assertStep()
    assert.equal(await page.locator('#visa_type').innerText(), 'H-1B')
    assert.equal(await page.locator('#citizenship-visa').getAttribute('aria-checked'), 'true')
    await closePopup()
    await page.getByRole('button', { name: /Clear Are you a citizen/ }).click()
    await openPopup()
    await click('.site-options summary')
    await change('.answer select', 'Yes')
    await fill()
    await assertStep()
    assert.equal(await page.locator('#citizenship-us_citizen').getAttribute('aria-checked'), 'true')
    await next()
    await fill()
    await assertStep()
    assert.equal(await page.locator('#employment_status').innerText(), 'Employed')
    await next()
    await fill()
    await assertStep()
    assert.equal(await page.locator('#experience').innerText(), '1-5')
    await next()
    await fill()
    await assertStep()
    assert.equal(await page.locator('#field_307').inputValue(), person.title)
    await next()
    await fill()
    await assertStep()
    assert.equal(await page.locator('#affiliated_company').inputValue(), person.company)
    await closePopup()
    await page.getByRole('button', { name: 'Check all steps' }).click()
    await page.getByText('All checks passed').waitFor()
    console.log('PASS seven-step wizard with Radix menus, radio, disclosure and required checkbox')
    await page.getByRole('button', { name: 'Identity', exact: false }).click()
    await page.locator('#date_of_birth').click()
    await page.getByRole('dialog', { name: 'Date of Birth' }).waitFor()
    await page.screenshot({ path: out + '/widget-calendar.png' })
    await page.keyboard.press('Escape')
    for (const width of [390, 820, 1360]) {
      await page.setViewportSize({ width, height: 870 })
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.screenshot({ path: out + '/widgets-' + width + '.png', fullPage: true })
    }
  },
)
