import assert from 'node:assert/strict'
import { testExtension } from './harness.mjs'

await testExtension(
  async ({
    page,
    site,
    worker,
    openPopup,
    closePopup,
    evaluate,
    click,
    change,
    fill,
    undo,
    body,
    shot,
  }) => {
    const auto = '.autoRefill input'
    const overwrite = '.refillRow input'
    const replacing = () => evaluate('document.querySelector(".refillRow input").checked')
    const newPerson = '[title="New person"]'
    const active = () =>
      worker.evaluate(
        async () =>
          Object.entries(await chrome.storage.session.get()).find(([key]) => key.startsWith('tab:'))[1]
            .profile,
      )
    const enabled = () => evaluate('document.querySelector(".autoRefill input").checked')
    const selected = () => page.locator('[role=radio][aria-checked=true]').getAttribute('id')
    const visa = page.locator('#citizenship-visa')
    const visaType = page.locator('#visa_type')
    const citizenship = async () => {
      await page.goto(site + '#widgets')
      await page.getByRole('button', { name: /Citizenship/ }).click()
    }
    // A manual branch selected before the first scan must survive a new person.
    await citizenship()
    await visa.click()
    await openPopup()
    assert.equal(await enabled(), false)
    await click(newPerson)
    assert.equal(await visaType.innerText(), 'Select an answer')
    await click(auto)
    await click(newPerson)
    assert.equal(await selected(), 'citizenship-visa')
    assert.equal(await visaType.innerText(), 'H-1B')
    assert.equal(await page.locator('.widgets [role=status]').innerText(), '5 / 5 valid')
    await closePopup()
    await visaType.click()
    await page.getByRole('option', { name: 'F-1', exact: true }).click()
    await openPopup()
    assert.equal(await enabled(), true)
    await click(newPerson)
    assert.equal(await selected(), 'citizenship-visa')
    assert.equal(await visaType.innerText(), 'F-1')
    await shot('refill-visa')
    assert.equal(await replacing(), false)
    const current = await active()
    await click('.refill')
    assert.equal(await selected(), 'citizenship-visa')
    assert.equal(await visaType.innerText(), 'F-1')
    await click(overwrite)
    assert.equal(await selected(), 'citizenship-visa')
    await click('.refill')
    assert.equal(await selected(), 'citizenship-green_card')
    assert.equal(await visaType.count(), 0)
    assert.equal((await active()).id, current.id)
    await undo()
    assert.equal(await selected(), 'citizenship-visa')
    assert.equal(await visaType.innerText(), 'F-1')
    await closePopup()
    // A change after filling reveals new controls with no previous edit history.
    await page.getByRole('button', { name: 'Reset', exact: true }).click()
    await citizenship()
    await openPopup()
    assert.equal(await replacing(), false)
    await fill()
    assert.equal(await selected(), 'citizenship-green_card')
    await closePopup()
    await visa.click()
    await openPopup()
    await click('.site-options summary')
    await change('.answer select', 'Yes')
    await click(newPerson)
    assert.equal(await selected(), 'citizenship-visa')
    assert.equal(await visaType.innerText(), 'H-1B')
    assert.equal(await page.locator('.widgets [role=status]').innerText(), '5 / 5 valid')
    await undo()
    assert.equal(await selected(), 'citizenship-visa')
    assert.equal(await visaType.innerText(), 'Select an answer')
    await closePopup()
    console.log(
      'PASS manual Visa before and after generation, new dependent controls, custom menu edits, undo',
    )

    await page.goto(site)
    await page.setContent(`<form aria-label="Applicant" data-fablefill="simulation">
    <input name="email" type="email">
    <input name="firstName">
    <input name="lastName">
    <input name="phone" type="tel">
    <label><input type="checkbox" name="include" required>Include test data</label>
    <label>Employment status<select name="employment"><option value="">Choose</option>
      <option>Employed</option><option>Student</option></select></label>
    <fieldset><legend>Contact method</legend>
      <label><input name="method" type="radio" value="call">Call</label>
      <label><input name="method" type="radio" value="post">Post</label>
    </fieldset>
    <label>Repeat password<input type="password" autocomplete="new-password" name="repeatPassword"></label>
    <label>New password<input type="password" autocomplete="new-password" name="password"></label>
    <label>School name<input name="schoolName" hidden></label>
    <button>Submit</button>
  </form>
  <form aria-label="Other"><input id="other" type="email"></form>
  <script>
    document.querySelector('select').onchange=e=>document.querySelector('[name=schoolName]').hidden=e.target.value!=='Student'
    document.querySelector('form').onsubmit=e=>{e.preventDefault();document.title='submitted'}
  </script>`)
    const field = (name) => page.locator('[name="' + name + '"]')
    const val = (name) => field(name).inputValue()
    const checkProfile = async (p) => {
      assert.equal(await val('email'), p.email)
      assert.equal(await val('lastName'), p.last)
      assert.equal(await val('password'), p.password)
      assert.equal(await val('repeatPassword'), p.password)
      assert.equal(await page.locator('#other').inputValue(), '')
      assert.notEqual(await page.title(), 'submitted')
    }
    const preserved = async () => {
      assert.equal(await val('employment'), 'Student')
      assert.equal(await val('phone'), '')
      assert.equal(await val('firstName'), 'My edit')
      assert.equal(await field('include').isChecked(), false)
      assert.equal(await page.locator('[value=post]').isChecked(), true)
    }
    await openPopup()
    await click(auto)
    assert.equal(await enabled(), false)
    await fill()
    const original = await active()
    await click('[title="Save person"]')
    await checkProfile(original)
    await closePopup()
    await field('firstName').fill('My edit')
    await field('phone').fill('')
    await field('employment').selectOption('Student')
    await field('include').uncheck()
    await page.locator('[value=post]').check()
    await openPopup()
    await click(newPerson)
    await checkProfile(original)
    await click('.refill')
    const second = await active()
    assert.notEqual(second.email, original.email)
    await checkProfile(second)
    assert(await val('schoolName'))
    await preserved()
    await undo()
    await checkProfile(original)
    assert.equal(await val('schoolName'), '')
    await preserved()
    await click(auto)
    await click(newPerson)
    await checkProfile(await active())
    await preserved()
    await click('[title="Saved people"]')
    await click('.saved button')
    await checkProfile(original)
    await preserved()
    await shot('refill')
    await click('[title=Preferences]')
    await change('.prefs > label select', 'WA')
    await click('.prefs .primary')
    const custom = await active()
    assert.equal(custom.state, 'WA')
    await checkProfile(custom)
    await preserved()
    await click(overwrite)
    await shot('refill-all')
    await click('.refill')
    assert.equal((await active()).id, custom.id)
    await checkProfile(custom)
    assert.equal(await val('firstName'), custom.first)
    assert.equal(await val('phone'), custom.phone)
    assert.equal(await val('employment'), 'Employed')
    assert.equal(await field('include').isChecked(), true)
    assert.equal(await page.locator('[value=call]').isChecked(), true)
    assert.doesNotMatch(await body(), /Preserved/)
    await undo()
    await preserved()
    // Only refills should honor the overwrite checkbox. Revert to safe mode
    // immediately when moving to another form, even in the same popup.
    const target = 'select[aria-label="Target form"]'
    const other = await evaluate(
      'Array.from(document.querySelectorAll("select[aria-label=\'Target form\'] option")).find(o=>o.text==="Other").value',
    )
    await change(target, other)
    assert.equal(await replacing(), false)
    assert.equal(await page.locator('#other').inputValue(), '')
    await closePopup()
    console.log(
      'PASS explicit refill, auto-refill, saved person, selected form only, manual radio, dropdown, cleared text and checkbox, confirmation pair',
    )
    // The site choice must not leak from the playground to another site.
    await page.route('https://refill.example/**', (r) =>
      r.fulfill({ contentType: 'text/html', body: '<form><input type="email"></form>' }),
    )
    await page.goto('https://refill.example/')
    await openPopup()
    assert.equal(await enabled(), false)
    await click(newPerson)
    assert.equal(await page.locator('input').inputValue(), '')
    assert.match(await body(), /Fill empty fields/)
    console.log('PASS auto-refill is opt-in per origin')
    await closePopup()
    // Keep one generated choice unchanged across more than eight undo batches.
    await page.route('https://refill.example/history', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: `<form>
      <select name="state"><option value="">Choose</option><option>WA</option><option>CA</option></select>
      <input name="city"><input name="email" type="email">
    </form>`,
      }),
    )
    await page.goto('https://refill.example/history')
    await openPopup()
    await click(auto)
    await fill()
    assert.equal(await val('state'), 'WA')
    for (let i = 0; i < 9; i++) await click(newPerson)
    const location = async (state) => {
      await click('[title=Preferences]')
      await change('.prefs > label select', state)
      await click('.prefs .primary')
    }
    await location('CA')
    assert.equal(await val('state'), 'CA')
    assert.equal(await val('city'), 'San Francisco')
    // Reselecting the old value is still a deliberate manual choice.
    await closePopup()
    await field('state').selectOption('WA')
    assert.equal(await val('state'), 'WA')
    // selectOption dispatches synthetic events. Reselect with actual keyboard input.
    await field('state').press('c')
    assert.equal(await val('state'), 'CA')
    await openPopup()
    await location('WA')
    assert.equal(await val('state'), 'CA')
    assert.equal(await val('city'), 'San Francisco')
    await click(overwrite)
    await click('.refill')
    assert.equal(await val('state'), 'WA')
    assert.equal(await val('city'), 'Seattle')
    await undo()
    assert.equal(await val('state'), 'CA')
    assert.equal(await val('city'), 'San Francisco')
    await click(newPerson)
    assert.equal(await val('state'), 'WA')
    assert.equal(await val('city'), 'Seattle')
    console.log('PASS repeated refills beyond the undo limit and deliberate reselection')
    await closePopup()
    await page.route('https://refill.example/manual', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: `<form>
      <label>Confirm email<input name="confirmEmail" type="email" value="old@example.com"></label>
      <label>Email<input name="email" type="email" value="old@example.com"></label>
      <label>Repeat password<input name="repeatPassword" type="password" autocomplete="new-password" value="OldExample123"></label>
      <label>New password<input name="password" type="password" autocomplete="new-password" value="OldExample123"></label>
      <input name="login" type="password" autocomplete="current-password" value="keep">
      <input name="otp" autocomplete="one-time-code" value="123123">
      <input name="ssn" value="000-00-0000">
      <input name="cardNumber" autocomplete="cc-number" value="4242">
      <label><input name="terms" type="checkbox" required>Accept the terms</label>
      </form>`,
      }),
    )
    await page.goto('https://refill.example/manual')
    await openPopup()
    const existing = await active()
    assert.equal(await replacing(), false)
    assert(await evaluate('document.querySelector(".refill").disabled'))
    await click(overwrite)
    await click('.refill')
    assert.equal((await active()).id, existing.id)
    for (const key of ['email', 'confirmEmail']) assert.equal(await val(key), existing.email)
    for (const key of ['password', 'repeatPassword']) assert.equal(await val(key), existing.password)
    assert.equal(await val('login'), 'keep')
    assert.equal(await val('otp'), '123123')
    assert.equal(await val('ssn'), '000-00-0000')
    assert.equal(await val('cardNumber'), '4242')
    assert.equal(await field('terms').isChecked(), false)
    await undo()
    for (const key of ['email', 'confirmEmail']) assert.equal(await val(key), 'old@example.com')
    for (const key of ['password', 'repeatPassword']) assert.equal(await val(key), 'OldExample123')
    console.log(
      'PASS refill the current person over manual values, reversed confirmation pairs, protected fields, and undo',
    )
  },
)
