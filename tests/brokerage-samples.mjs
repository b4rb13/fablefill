import assert from 'node:assert/strict'
import { testExtension } from './harness.mjs'

const toggle = '[data-option=profileSamples]'
const answers = '.answer select'

await testExtension(
  async ({
    page,
    site,
    openPopup,
    closePopup,
    click,
    fill,
    input,
    undo,
    evaluate,
    change,
    wait,
    shot,
  }) => {
    const url = process.env.BROKERAGE_URL || 'https://playground.example/'
    if (!process.env.BROKERAGE_URL) {
      await page.route(url + '**', async (route) => {
        const path = new URL(route.request().url()).pathname
        await route.fulfill({ response: await page.request.get(site + path.slice(1)) })
      })
    }
    const enabled = () => evaluate('document.querySelector("[data-option=profileSamples]").checked')
    const count = () => page.locator('.tracker .count').innerText()
    const selected = (name, value) => input(name).and(page.locator('[value="' + value + '"]'))
    const checkAnswers = async (answer) => {
      for (const name of ['brokerAffiliation', 'controlPerson', 'politicallyExposed']) {
        assert.equal(await input(name).and(page.locator(':checked')).count(), answer ? 1 : 0, name)
        if (answer) assert(await selected(name, answer).isChecked(), name)
      }
      assert.equal(await input('consent').isChecked(), !!answer)
      if (await input('contactAdult').count())
        assert.equal(await input('contactAdult').isChecked(), !!answer)
    }
    const complete = async (total) => {
      await wait(async () => !(await page.getByText('Checking file…').count()))
      assert.equal(await count(), total + ' / ' + total)
      assert.equal(await page.locator('#brokerage :invalid, #brokerage [aria-invalid=true]').count(), 0)
      assert.equal(await page.locator('.broker-review[open]').count(), 0)
    }
    await page.goto(url + '#profile')
    await page.locator('.profile-form').waitFor()
    await openPopup()
    assert.equal(await enabled(), false)
    await click(toggle)
    await closePopup()
    await page.goto(url + '#brokerage')
    await page.locator('#brokerage').waitFor()
    await openPopup()
    assert.equal(await enabled(), true)
    await fill()
    assert(await input('addContact').isChecked())
    await checkAnswers('No')
    for (const name of ['trustedFirst', 'trustedLast', 'trustedEmail', 'trustedPhone', 'relationship'])
      assert.ok(await input(name).inputValue(), name)
    assert.notEqual(await input('trustedEmail').inputValue(), await input('email').inputValue())
    assert.notEqual(await input('trustedPhone').inputValue(), await input('mobile').inputValue())
    assert.equal(await input('differentAddress').isChecked(), false)
    for (const name of ['ssn', 'idFront', 'proofAddress'])
      assert.equal(await input(name).inputValue(), '')
    await undo()
    assert.equal(await count(), '0 / 37')
    assert.equal(await input('trustedEmail').count(), 0)
    console.log(
      'PASS Profile samples shared with Full profile, separate contact, disclosures and both confirmations, independent files/SSN, undo',
    )

    await click(toggle)
    await click('[data-option=ssn]')
    await click('[data-option=files]')
    await fill()
    await checkAnswers(null)
    assert.equal(await input('addContact').isChecked(), false)
    await click(toggle)
    assert.equal(await input('addContact').isChecked(), false)
    await shot('brokerage-samples-hosted')
    await fill()
    await complete(51)
    await checkAnswers('No')
    await click('[data-filter=review]')
    assert.equal(await evaluate('document.querySelectorAll(".field").length'), 0)
    await undo()
    assert.equal(await input('addContact').isChecked(), false)
    assert.ok(await input('email').inputValue())
    await closePopup()
    console.log('PASS opt-in after partial fill reaches 51/51 with no remaining review items')

    const reset = async () => page.locator('button.reset').click()
    await reset()
    await input('differentAddress').check()
    await openPopup()
    await change(answers, 'Yes')
    await fill()
    await complete(61)
    await checkAnswers('Yes')
    for (const name of ['firmName', 'stockSymbol', 'publicRole', 'firmLetter'])
      assert.ok(await input(name).inputValue(), name)
    await closePopup()
    await input('addContact').uncheck()
    await selected('controlPerson', 'No').check()
    await input('consent').uncheck()
    await input('firstName').fill('')
    await openPopup()
    await fill()
    await click('.refill')
    assert.equal(await input('addContact').isChecked(), false)
    assert.equal(await input('consent').isChecked(), false)
    assert(await selected('controlPerson', 'No').isChecked())
    await closePopup()
    console.log('PASS 61/61 with all follow-ups, subsequent fill and refill preserve manual decisions')

    await reset()
    await input('addContact').check()
    await openPopup()
    await change(answers, 'Manual')
    await closePopup()
    await openPopup()
    await fill()
    await checkAnswers(null)
    assert.ok(await input('trustedEmail').inputValue())
    await change(answers, 'No')
    await click('[title^="Lock I confirm the test contact"]')
    await fill()
    assert.equal(await input('contactAdult').isChecked(), false)
    assert(await input('consent').isChecked())
    await click('[title^="Unlock I confirm the test contact"]')
    await fill()
    await complete(51)
    await closePopup()
    console.log(
      'PASS manual mode survives reopen, manually opened contact, individual confirmation lock',
    )

    await reset()
    await openPopup()
    await fill()
    await closePopup()
    await input('trustedEmail').fill('manual@example.com')
    await openPopup()
    await undo()
    assert(await input('addContact').isChecked(), 'Undo must keep manual contact edits visible')
    assert.equal(await input('trustedEmail').inputValue(), 'manual@example.com')
    assert.equal(await input('trustedPhone').inputValue(), '')
    await closePopup()

    await reset()
    await openPopup()
    await fill()
    const phone = await input('trustedPhone').inputValue()
    await click('[title="Lock Contact phone"]')
    await undo()
    assert(await input('addContact').isChecked(), 'Undo must keep locked contact fields visible')
    assert.equal(await input('trustedPhone').inputValue(), phone)
    assert.equal(await input('trustedEmail').inputValue(), '')
    console.log('PASS Undo keeps edited and locked contact data visible')
  },
)

await testExtension(async ({ page, worker, openPopup, closePopup, click, fill, input, evaluate }) => {
  const origin = 'https://example.test'
  // Older installs persisted a placeholder Manual even though there was no hosted answer picker.
  await worker.evaluate(
    (origin) =>
      chrome.storage.local.set({
        ['site:' + origin]: { profileSamples: true, answer: 'Manual' },
      }),
    origin,
  )
  await page.route(origin + '/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `
    <form data-fablefill="simulation">
      <label><input type="checkbox" name="contactAdult" required>I confirm the test contact is 18 or older.</label>
      <label><input type="checkbox" name="consent" required>I agree to the account terms.</label>
      <label><input type="checkbox" name="addContact">Add me to the mailing list</label>
      <fieldset><legend>Are you a politically exposed person?</legend>
        <label><input type="radio" name="politicallyExposed" value="Yes" required>Yes, I agree</label>
        <label><input type="radio" name="politicallyExposed" value="No" required>No</label>
      </fieldset>
      <fieldset><legend>Authorize a transfer?</legend>
        <label><input type="radio" name="brokerAffiliation" value="Yes" required>Yes</label>
        <label><input type="radio" name="brokerAffiliation" value="No" required>No</label>
      </fieldset>
    </form>`,
    }),
  )
  await page.goto(origin)
  await openPopup()
  await fill()
  assert(await input('contactAdult').isChecked())
  assert.equal(await page.locator('input:checked').count(), 1)
  // A click on the page can dismiss the native action popup in Chromium.
  await closePopup()
  await input('contactAdult').uncheck()
  await page.locator('form').evaluate((f) => f.removeAttribute('data-fablefill'))
  await openPopup()
  await click('[title="Scan again"]')
  assert.equal(await evaluate('document.querySelector("[data-option=profileSamples]")'), null)
  assert.equal(await evaluate('document.querySelector(".actions .primary").disabled'), true)
  assert.equal(await page.locator('input:checked').count(), 0)
  console.log('PASS upgrade, lookalike labels, unrelated agreements, altered options and unmarked forms')
})
