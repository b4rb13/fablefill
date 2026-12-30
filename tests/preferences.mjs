import assert from 'node:assert/strict'
import { testExtension } from './harness.mjs'

await testExtension(
  async ({ page, site, openPopup, closePopup, evaluate, click, fill, undo, input, shot, change }) => {
    const show = async (other) => {
      await openPopup(other)
      await click('[title=Preferences]')
    }
    const settings = () =>
      evaluate(
        'Object.fromEntries([...document.querySelectorAll("[data-option]")].map(el=>[el.dataset.option,el.checked]))',
      )
    const enabled = { files: true, sandbox: true, ssn: false, profileSamples: true }
    await page.goto(site + '#brokerage')
    await page.locator('#brokerage').waitFor()
    await openPopup()
    await shot('brokerage-popup')
    await click('.site-options summary')
    await change('.answer select', 'Yes')
    await click('[title=Preferences]')
    assert.deepEqual(await settings(), { files: false, ssn: true, sandbox: false, profileSamples: true })
    for (const option of ['files', 'sandbox', 'ssn']) await click('[data-option=' + option + ']')
    await closePopup()
    await page.reload()
    await show()
    assert.deepEqual(await settings(), enabled)
    await click('[title=Back]')
    assert.equal(await evaluate('document.querySelector(".answer select").value'), 'Yes')
    await closePopup()
    const other = await page.context().newPage()
    await other.goto(site + '?settings=copy#payments')
    await other.locator('[name=cardNumber]').waitFor()
    await show(other)
    assert.deepEqual(await settings(), enabled)
    await click('[title=Back]')
    await fill()
    assert.equal(await other.locator('[name=ssn]').inputValue(), '')
    assert.equal(await other.locator('[name=cardNumber]').inputValue(), '4242424242424242')
    await closePopup()
    await other.route('https://test.example/**', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<form data-fablefill="simulation"><input name="ssn"><input type="file" accept="image/png"><input name="cardNumber"><label><input type="checkbox" name="consent" required>I confirm acceptance</label></form>',
      }),
    )
    await other.goto('https://test.example/')
    await show(other)
    assert.deepEqual(await settings(), {
      files: false,
      sandbox: false,
      ssn: false,
      profileSamples: false,
    })
    await click('[title=Back]')
    assert(await evaluate('document.querySelector(".actions .primary").disabled'))
    await closePopup()
    await other.close()
    await page.bringToFront()
    await show()
    assert.deepEqual(await settings(), enabled)
    for (const option of ['files', 'sandbox']) await click('[data-option=' + option + ']')
    await closePopup()
    await show()
    assert.deepEqual(await settings(), {
      files: false,
      sandbox: false,
      ssn: false,
      profileSamples: true,
    })
    await closePopup()
    console.log(
      'PASS per-origin switches across reopen, refresh, tabs, other origins, and switching off',
    )

    await page.setContent(`<form>
   <input autocomplete="current-password" name="oldPassword" type="password" minlength="48">
   <input type="password" name="password" autocomplete="new-password" value="Fixture9!Manual">
   <input type="password" name="password_confirmation" autocomplete="new-password">
   <input type="email" name="email" value="custom@example.com">
   <input type="email" name="repeatEmail">
   <label><input type="checkbox" name="include" required>Include sample row</label>
   <label><input type="checkbox" name="terms" required>Accept the terms</label>
   <label><input type="checkbox" name="optional">Optional</label>
   <fieldset><legend>Contact preference</legend><label><input name="preference" value="mail" type="radio">Post</label><label><input name="preference" value="other" type="radio">Other</label></fieldset>
  </form>`)
    await openPopup()
    await fill()
    assert.equal(await input('oldPassword').inputValue(), '')
    assert.equal(await input('password_confirmation').inputValue(), 'Fixture9!Manual')
    assert.equal(await input('repeatEmail').inputValue(), 'custom@example.com')
    assert(await input('include').isChecked())
    assert(!(await input('terms').isChecked()))
    assert(!(await input('optional').isChecked()))
    assert.equal(await page.locator('[type=radio]:checked').count(), 1)
    await undo()
    assert.equal(await input('password_confirmation').inputValue(), '')
    assert.equal(await input('password').inputValue(), 'Fixture9!Manual')
    assert(!(await input('include').isChecked()))
    await closePopup()
    await page.setContent(`<form>
    <input type="password" name="password" autocomplete="new-password" minlength="20">
    <input type="password" name="confirm_password" autocomplete="new-password" maxlength="24" pattern=".*@.*">
   </form>`)
    await openPopup()
    await fill()
    const password = await input('password').inputValue()
    assert.match(password, /@/)
    assert.equal(password, await input('confirm_password').inputValue())
    console.log(
      'PASS manual confirmations, matching constraints, ordinary radio and checkbox undo, protected controls',
    )
  },
)
