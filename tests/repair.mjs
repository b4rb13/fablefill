import assert from 'node:assert/strict'
import { testExtension } from './harness.mjs'

await testExtension(
  async ({ page, openPopup, closePopup, evaluate, click, fill, undo, chooseType, body }) => {
    const val = (id) => page.locator('#' + id).inputValue()
    // A mock HTTPS origin exercises the production safeguards without any requests
    // to a real brokerage, authentication service, or external form.
    await page.route('https://widgets.example/**', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: `
  <form onsubmit="event.preventDefault();document.title='submitted'">
    <div><label for="tax_id">SSN/ITIN</label><input type="password" inputmode="numeric" autocomplete="off" id="tax_id"></div>
    <label>Confirm SSN<input type="password" name="confirm_ssn" id="confirm" maxlength="9"></label>
    <label>SSN last 4<input type="password" id="ssn_last4" maxlength="4"></label>
    <label>SSN<input type="password" autocomplete="current-password" id="current"></label>
    <label>SSN<input type="password" autocomplete="one-time-code" id="code"></label>
    <label>Sign in<input type="password" id="login"></label>
    <div><span>First name</span><div><input id="field_18"></div></div>
    <div><span>Mobile number</span><input id="late" type="tel" aria-describedby="tip"
      onblur="setTimeout(()=>{const bad=!this.value.startsWith('+1'); this.setAttribute('aria-invalid',String(bad));document.getElementById('tip').innerText=bad?'Include country code +1':''},80)">
      <small id="tip"></small></div>
    <label>Phone Number<input id="manual" type="tel" pattern="\\+1[0-9]{10}" value="555"></label>
    <div role="radiogroup" aria-label="Are you a citizen of the United States?">
      <button type="button" id="citizen" role="radio" aria-checked="false">Yes</button>
      <button type="button" role="radio" aria-checked="false">Visa</button>
    </div>
    <fieldset><legend>Do any of the following apply to you?</legend>
      <button type="button" aria-pressed="false">A senior political figure</button>
      <button type="button" aria-pressed="false">None of the above apply to me.</button>
    </fieldset>
    <label for="affiliation_confirm">I confirm my answer</label>
    <button id="affiliation_confirm" type="button" role="checkbox" aria-checked="false" aria-required="true"></button>
    <button id="danger" type="submit" aria-haspopup="dialog">Date of birth</button>
    <button type="button" aria-haspopup="dialog">More info</button>
    <button type="button" id="birth_delete">Delete birthday</button>
    <button type="button" aria-pressed="false">Subscribe</button>
    <button type="submit">Save and continue</button>
  </form>
  <script>document.addEventListener("click",e=>{if(e.target.tagName==="BUTTON")document.title="clicked"})</script>`,
      }),
    )
    await page.goto('https://widgets.example/')
    await openPopup()
    assert.equal(await evaluate('document.querySelector("[data-option=ssn]").checked'), false)
    await fill()
    assert.equal(await val('tax_id'), '')
    assert(await val('field_18'))
    assert.match(await val('late'), /^\+1\d{10}$/)
    assert.equal(await val('manual'), '555')
    await click('.site-options summary')
    await click('[data-option=ssn]')
    assert.equal(await evaluate('document.querySelector("select[aria-label^=Test]").value'), 'reserved')
    await fill()
    assert.equal(await val('tax_id'), '999123456')
    assert.equal(await val('confirm'), await val('tax_id'))
    assert.equal(await val('ssn_last4'), '3456')
    for (const id of ['login', 'code', 'current']) assert.equal(await val(id), '')
    assert.equal(await page.title(), '')
    assert(await evaluate('document.querySelector(".actions .primary").disabled'))
    assert.equal(await evaluate('document.querySelector(".refill").innerText'), 'Refill form')
    await chooseType('Phone Number', 'international')
    await click('[title="Scan again"]')
    assert.match(await body(), /Apply Phone/)
    await fill()
    assert.equal(await val('manual'), await val('late'))
    await undo()
    assert.equal(await val('manual'), '555')
    await closePopup()
    await page.locator('#late').fill('+14155550199')
    await openPopup()
    await click('.refill')
    assert.equal(await val('late'), '+14155550199')
    assert.equal(await page.title(), '')
    console.log(
      'PASS masked IDs and confirmations, credentials and declarations protected, late +1 correction, manual replacement and user edits',
    )
  },
)

await testExtension(async ({ page, openPopup, closePopup, click, fill, evaluate, body }) => {
  // Serve the playground build on a mocked non-loopback origin. Exercise the
  // real Radix components with all simulator-only behavior switched off.
  await page.route('https://wizard.example/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/') return route.fulfill({ path: 'playground/dist/index.html' })
    if (/^\/assets\/[a-zA-Z0-9._-]+$/.test(path))
      return route.fulfill({ path: 'playground/dist' + path })
    return route.abort()
  })
  await page.goto('https://wizard.example/#widgets')
  await page.locator('#tax_id').waitFor()
  const advance = async () => {
    await closePopup()
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    await openPopup()
  }
  const disabled = () => evaluate('document.querySelector(".actions .primary").disabled')
  await openPopup()
  await click('.site-options summary')
  await click('[data-option=ssn]')
  await fill()
  assert.equal(await page.locator('#tax_id').inputValue(), '999123456')
  await advance()
  await closePopup()
  await page.locator('#state').click()
  await page.getByRole('option', { name: 'California (CA)' }).click()
  await openPopup()
  await fill()
  assert.equal(await page.locator('#postal_code').inputValue(), '94103')
  assert.equal(await page.locator('#city').inputValue(), 'San Francisco')
  await advance()
  assert(await disabled(), await body())
  await closePopup()
  await page.locator('#citizenship-visa').click()
  await openPopup()
  await fill()
  assert.equal(await page.locator('#country_of_citizenship').innerText(), 'Canada')
  for (let i = 4; i <= 6; i++) {
    await advance()
    await fill()
    assert.doesNotMatch(await body(), /to review/)
  }
  await advance()
  assert(await disabled(), await body())
  assert.equal(await page.locator('form [aria-pressed=true]').count(), 0)
  await closePopup()
  await page.getByRole('button', { name: /^None of/ }).click()
  await openPopup()
  assert(await disabled(), await body())
  assert.equal(await page.locator('#affiliation_confirm').getAttribute('aria-checked'), 'false')
  console.log(
    'PASS isolated external-origin wizard, conditional visa, preselected state and protected declarations',
  )
})
