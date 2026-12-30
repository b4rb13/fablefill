import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { testExtension } from './harness.mjs'
const hosted = process.argv.includes('--hosted')
await testExtension(
  async ({
    page,
    site,
    out,
    openPopup,
    closePopup,
    click,
    fill,
    undo,
    input,
    shot,
    body,
    evaluate,
    wait,
  }) => {
    const count = () => page.locator('.profile-tracker .count').innerText()
    const issues = () =>
      page
        .locator('.profile-form [aria-invalid=true],.profile-form :invalid')
        .evaluateAll((els) => [...new Set(els.map((el) => el.name))])
    const get = (k) => input(k).inputValue()
    const check = async (label) => {
      await page.waitForTimeout(100)
      const invalid = await issues(),
        progress = await count()
      if (invalid.length || !progress.match(/^(\d+) \/ \1$/))
        console.log(
          label,
          progress,
          invalid,
          await page.locator('.profile-form small.error').allTextContents(),
        )
      assert.deepEqual(invalid, [])
      assert.match(progress, /^(\d+) \/ \1$/)
      console.log('PASS', label, progress)
    }
    if (hosted) {
      // Serve the built playground at a non-loopback HTTPS origin in CI.
      const url = process.env.PROFILE_URL || 'https://playground.example/'
      if (!process.env.PROFILE_URL)
        await page.route(url + '**', async (route) => {
          const response = await page.request.get(
            site + new URL(route.request().url()).pathname.slice(1),
          )
          await route.fulfill({ response })
        })
      await page.goto(url + '#profile')
    } else await page.goto(site + '#profile')
    await page.locator('.profile-form').waitFor()
    const requests = []
    page.on('request', (r) => requests.push(r.url()))
    assert.equal(await count(), '0 / 116')
    await page.waitForTimeout(200)
    await page.screenshot({ path: out + '/profile.png' })
    await openPopup()
    const referenceRecord = await evaluate(
      "chrome.runtime.sendMessage({action:'scan'}).then(s=>s.record)",
    )
    await shot('popup-profile')
    await fill()
    const samples = page.getByLabel('Add test values', { exact: true })
    if (hosted) {
      await closePopup()
      assert.equal(await samples.isChecked(), false)
      assert.deepEqual(await page.locator('.profile-form small.error').allTextContents(), [])
      assert.equal(await get('ssn'), '')
      assert.equal(await get('passport'), '')
      assert.equal(await get('timezone'), referenceRecord.timezone)
      await samples.check()
    }
    await check('profile')
    await closePopup()
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Export 112-field JSON' }).click()
    const record = JSON.parse(await readFile(await (await download).path(), 'utf8'))
    assert.equal(Object.keys(record).length, 112)
    const diff = Object.keys(record).filter(
      (k) => JSON.stringify(record[k]) !== JSON.stringify(referenceRecord[k]),
    )
    assert.deepEqual(
      diff,
      [],
      'Mismatch between generated values and form export for ' + diff.join(', '),
    )
    assert.equal(record.password_sha256, createHash('sha256').update(record.password).digest('hex'))
    assert.equal(record.ssn, '000-00-0000')
    assert.equal(record.full_name, [record.given_name, record.middle_initial, record.surname].join(' '))
    assert(
      Array.isArray(record.core_skills) &&
        Array.isArray(record.tools_software) &&
        Array.isArray(record.benefits),
    )
    assert.notEqual(record.email, record.gmail)
    assert.equal(record.mobile, await get('mobile'))
    assert.equal(record.mobile.replaceAll('-', '').length, 10)
    assert.equal(await get('confirm_email'), record.email)
    assert.equal(await get('confirm_password'), record.password)
    assert.equal(await get('confirm_ssn'), record.ssn)
    assert.equal(await get('ssn_last4'), '0000')
    if (process.env.PROFILE_SCHEMA) {
      const reference = JSON.parse(await readFile(process.env.PROFILE_SCHEMA, 'utf8'))
      const schema = (obj) =>
        Object.fromEntries(
          Object.entries(obj).map(([k, v]) => [k, Array.isArray(v) ? 'array' : typeof v]),
        )
      assert.deepEqual(schema(record), schema(reference))
      console.log('PASS external JSON key and type comparison')
    }
    const original = await get('full_name')
    await page.getByLabel('Include related profiles').check()
    await openPopup()
    await fill()
    await check('extra profiles')
    const expanded = await page
      .locator('.profile-form')
      .evaluate((f) => Object.fromEntries(new FormData(f)))
    const wrong = Object.keys(referenceRecord).filter(
      (k) => !Object.hasOwn(record, k) && String(referenceRecord[k]) !== expanded[k],
    )
    assert.deepEqual(wrong, [], 'Mismatch in related data for ' + wrong.join(', '))
    await click('[data-filter="review"]')
    assert.equal(await evaluate('document.querySelectorAll(".field").length'), 0)
    await click('[data-filter="all"]')
    assert.equal(await evaluate('document.querySelectorAll(".field").length'), 203)
    assert.equal(await get('full_name'), original)
    await undo()
    assert.equal(await get('employee_id'), '')
    assert.equal(await get('full_name'), original)
    await fill()
    await click('[title=Preferences]')
    await evaluate(
      "(()=>{const el=document.querySelector('.prefs>label select'); el.value='" +
        (record.state === 'MA' ? 'NY' : 'MA') +
        "'; el.dispatchEvent(new Event('change',{bubbles:true}))})()",
    )
    await click('.prefs .primary')
    await click('.refill')
    await check('new profile and derived values')
    await undo()
    await check('undo generated profile update')
    assert.equal(await get('full_name'), original)
    assert.equal(await get('driver_license'), record.driver_license)
    assert.equal(await get('signature'), record.signature)
    await closePopup()
    if (hosted) {
      await input('signature').fill('Manual test signature')
      await samples.uncheck()
      await wait(async () => (await get('passport')) === '')
      assert.equal(await input('online_now').and(page.locator(':checked')).count(), 0)
      assert.equal(await get('signature'), 'Manual test signature')
      assert.equal(await get('ssn'), '')
      const next = page.getByRole('button', { name: 'Find next issue' })
      await next.click()
      assert.equal(await page.evaluate(() => document.activeElement.name), 'race')
      await next.click()
      assert.equal(await page.evaluate(() => document.activeElement.name), 'mother_maiden_name')
      await samples.check()
      await check('restored examples')
      assert.equal(await get('signature'), 'Manual test signature')
    }
    for (const name of [
      'confirm_password',
      'confirm_ssn',
      'confirm_email',
      'ssn_last4',
      'state_full',
      'full_name',
      'password_sha256',
      'annual_salary_range',
      'average_order',
    ]) {
      const original = await get(name)
      await input(name).fill(name === 'average_order' ? '99999' : 'bad-value')
      assert((await issues()).includes(name === 'average_order' ? 'lifetime_spend' : name), name)
      if (name === 'average_order') {
        await page.getByRole('button', { name: /Use matching value for Lifetime spend/i }).click()
        assert.equal(Number(await get('lifetime_spend')), 99999 * Number(await get('orders')))
        await input(name).fill(original)
        await page.getByRole('button', { name: /Use matching value for Lifetime spend/i }).click()
      } else {
        await input(name).locator('..').locator('.apply-match').click()
        assert.equal(await get(name), original)
      }
    }
    await check('repair confirmation, salary, name, digest and order errors')
    await input('confirm_password').fill((await get('password')) + ' ')
    assert((await issues()).includes('confirm_password'))
    await input('confirm_password').locator('..').locator('.apply-match').click()
    await input('annual_salary_range').fill('')
    await page.getByRole('button', { name: 'Find next issue' }).click()
    await input('annual_salary_range').locator('..').locator('.apply-match').click()
    await check('exact password match and missing annual range')
    for (const [name, bad] of [
      ['id', '123'],
      ['salary_range', '$5,000 - $4,000 / month'],
    ]) {
      const original = await get(name)
      await input(name).fill(bad)
      assert((await issues()).includes(name), name)
      await input(name).fill(original)
    }
    await page.getByRole('button', { name: 'Validate form' }).first().click()
    await page.locator('.broker-intro [role=status]').waitFor()
    for (const width of [320, 390, 820, 1360]) {
      await page.setViewportSize({ width, height: 900 })
      await page.evaluate(() => scrollTo(0, 0))
      await page.waitForTimeout(140)
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        width + ' overflow',
      )
      await page.screenshot({ path: out + '/profile-' + width + '.png' })
    }
    await page.getByLabel('Include related profiles').uncheck()
    assert.equal(await count(), '116 / 116')
    await page.getByLabel('Include related profiles').check()
    await wait(async () => (await count()) === (hosted ? '117 / 203' : '116 / 203'))
    await page.locator('.reset').click()
    assert.match(await count(), /^0 \/ /)
    await openPopup()
    await fill()
    await check('one-click expanded form after reset')
    await undo()
    assert.match(await count(), /^0 \/ /)
    if (hosted) {
      await closePopup()
      await samples.uncheck()
      await openPopup()
      if (!(await evaluate('document.querySelector(".site-options").open')))
        await click('.site-options summary')
      await click('[data-option=ssn]')
      await fill()
      await closePopup()
      assert.equal(await get('ssn'), '000-00-0000')
      assert.equal(await get('passport'), '')
      await samples.check()
      await check('hosted with extension test SSNs enabled')
      await page.getByLabel('Include related profiles').uncheck()
      await input('email').fill('edited@example.com')
      await openPopup()
      assert.match(await body(), /Fix fields \(1\)/)
      await fill()
      assert.equal(await get('confirm_email'), 'edited@example.com')
      await check('extension repairs the confirmation of an edited email')
      await closePopup()
      await samples.uncheck()
      await wait(async () => (await get('passport')) === '')
      assert.equal(await get('ssn'), '000-00-0000')
    }
    assert.deepEqual(requests, [])
    console.log('PASS validation, widths, reset, undo and no page requests')
  },
)
