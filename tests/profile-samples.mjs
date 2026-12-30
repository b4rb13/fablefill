import assert from 'node:assert/strict'
import { testExtension } from './harness.mjs'

const base = [
  'race',
  'mother_maiden_name',
  'disease_history',
  'signature',
  'password_sha256',
  'security_question',
  'security_answer',
  'verified_status',
  'two_factor_auth',
  'subscribed',
  'allow_notice',
  'online_now',
  'passport',
  'driver_license',
]
const toggle = '[data-option="profileSamples"]'

await testExtension(
  async ({
    page,
    site,
    openPopup,
    closePopup,
    click,
    fill,
    undo,
    evaluate,
    body,
    input,
    wait,
    shot,
  }) => {
    const url = process.env.PROFILE_URL || 'https://playground.example/'
    if (!process.env.PROFILE_URL) {
      await page.route(url + '**', async (route) => {
        const path = new URL(route.request().url()).pathname
        await route.fulfill({ response: await page.request.get(site + path.slice(1)) })
      })
    }
    await page.goto(url + '#profile')
    const samples = page.getByLabel('Add test values', { exact: true })
    await samples.waitFor()
    const values = () =>
      page.locator('.profile-form').evaluate((f) => Object.fromEntries(new FormData(f)))
    const count = () => page.locator('.profile-tracker .count').innerText()
    const record = () => evaluate("chrome.runtime.sendMessage({action:'scan'}).then(s=>s.record)")
    const matches = async (keys, expected) => {
      const v = await values()
      assert.deepEqual(
        keys.filter((k) => (v[k] ?? '') !== (expected[k] ?? '')),
        [],
      )
      assert.equal(await samples.isChecked(), false)
    }
    const enabled = () => evaluate('document.querySelector("[data-option=profileSamples]").checked')
    await openPopup()
    assert.equal(await enabled(), false)
    assert.equal(await evaluate('document.querySelector(".site-options").open'), true)
    assert.match(await body(), /14 samples off/)
    await shot('profile-samples-default')
    const first = await record()
    await click('[data-option=ssn]')
    assert.match(await body(), /This form requires zeros/)
    await fill()
    await matches(base, {})
    assert.equal(await count(), '102 / 116')
    await click(toggle)
    await matches(base, {})
    assert.match(await body(), /Fill empty fields \(14\)/)
    await page.waitForTimeout(200)
    await shot('profile-samples-enabled')
    await fill()
    await matches(base, first)
    assert.equal(await count(), '116 / 116')
    await undo()
    await matches(base, {})
    assert.equal(await count(), '102 / 116')
    await closePopup()
    await page.getByLabel('Include related profiles').check()
    await openPopup()
    assert.equal(await enabled(), true)
    await fill()
    const all = [...base, 'verified']
    await matches(all, first)
    assert.equal(await count(), '203 / 203')
    console.log(
      'PASS all 14 protected examples, undo, site preference, related verification status and 203 checks',
    )
    await click('[title="New person"]')
    const second = await record()
    await click('.refill')
    await matches(all, second)
    assert.equal(await count(), '203 / 203')
    await undo()
    await matches(all, first)
    assert.equal(await count(), '203 / 203')
    await click('[title="Lock Passport"]')
    await closePopup()
    await input('signature').fill('My test signature')
    await openPopup()
    await click('.refill')
    await matches(all, { ...second, passport: first.passport, signature: 'My test signature' })
    await click(toggle)
    await closePopup()
    await page.locator('.reset').click()
    await openPopup()
    assert.equal(await enabled(), false)
    await fill()
    await matches(all, {})
    assert.equal(await count(), '188 / 203')
    assert.equal(await input('ssn').inputValue(), '000-00-0000')
    await click(toggle)
    await click('[data-option=ssn]')
    await closePopup()
    await page.locator('.reset').click()
    await openPopup()
    await fill()
    await matches(all, second)
    assert.equal(await count(), '200 / 203')
    assert.equal(await input('ssn').inputValue(), '')
    await click('[data-option=ssn]')
    await fill()
    await wait(async () => (await count()) === '203 / 203')
    assert.equal(
      await page.locator('.profile-form [aria-invalid=true],.profile-form :invalid').count(),
      0,
    )
    console.log('PASS new person, refill, individual locks, manual edits and independent SSN switch')
  },
)

// A page cannot enable the option, a group cannot propagate it, and a
// marked form cannot turn it into permission to answer unrelated prompts.
await testExtension(
  async ({
    page,
    worker,
    openPopup,
    closePopup,
    click,
    fill,
    input,
    evaluate,
    attach,
    triggerAction,
    wait,
    shot,
  }) => {
    const origin = 'https://app.example'
    const other = 'https://stage.example'
    const form = `<form data-fablefill="simulation" name="test">
    <label>Passport<input name="passport"></label>
    <label>Two-factor authentication<input autocomplete="one-time-code" name="two_factor_auth"></label>
    <label>Security answer<input type="password" name="security_answer" autocomplete="current-password"></label>
    <label>Accept terms<input type="checkbox" name="accept_terms" required></label>
    <label>Signature to certify<input name="signature"></label>
    <fieldset><legend>Subscribed</legend>
      <label><input type="radio" name="subscribed" value="Yes">Yes, send marketing</label>
      <label><input type="radio" name="subscribed" value="No">No</label>
    </fieldset>
    <label>Other<input name="other" data-fake="record.passport"></label>
    <label>Test SSN<input name="ssn"></label>
  </form>`
    await page.route('https://*.example/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: form }),
    )
    await worker.evaluate(
      async ([origin, other]) => {
        await chrome.storage.local.set({
          siteGroups: [{ id: 'test', name: 'QA', sites: [origin, other] }],
          ['site:' + origin]: { files: true, ssn: false },
          'rules:group:test': { [JSON.stringify(['test', 'passport', 'text'])]: 'email' },
        })
      },
      [origin, other],
    )
    await page.goto(origin)
    await openPopup()
    const enabled = () => evaluate('document.querySelector("[data-option=profileSamples]").checked')
    assert.equal(await enabled(), false)
    await click(toggle)
    await closePopup()
    await page.goto(other)
    await openPopup()
    assert.equal(await enabled(), false)
    await closePopup()
    await page.goto(origin)
    await openPopup()
    assert.equal(await enabled(), true)
    await click('[title=Preferences]')
    assert.equal(await enabled(), true)
    assert.equal(await evaluate('document.querySelector("[data-option=files]").checked'), true)
    await click('[data-mode=panel]')
    await closePopup()
    await triggerAction()
    await attach('sidepanel')
    await wait(() => evaluate('!!document.querySelector("[data-option=profileSamples]")'))
    assert.equal(await enabled(), true)
    await shot('profile-samples-panel')
    await fill()
    const values = () => page.locator('form').evaluate((f) => Object.fromEntries(new FormData(f)))
    const passport = await input('passport').inputValue()
    assert.match(passport, /^TEST-PASS-\d{6}$/)
    assert.deepEqual(await values(), {
      passport,
      two_factor_auth: '',
      security_answer: '',
      signature: '',
      other: '',
      ssn: '',
    })
    await input('passport').fill('')
    await page.locator('form').evaluate((f) => f.removeAttribute('data-fablefill'))
    await click('[title="Scan again"]')
    assert.equal(await evaluate('document.querySelector("[data-option=profileSamples]") === null'), true)
    assert.equal(await evaluate('document.querySelector(".refill").disabled'), true)
    assert.equal(await evaluate('document.querySelector(".actions .primary").disabled'), true)
    assert.equal(await input('passport').inputValue(), '')
    console.log(
      'PASS saved choice in side panel and Preferences, separate grouped origins, unmarked forms, login codes, declarations and mappings',
    )
  },
)
