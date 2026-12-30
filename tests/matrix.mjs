import assert from 'node:assert/strict'
import { testExtension } from './harness.mjs'

// Deliberately independent of the playground's locations and validation helpers.
const scenarios = [
  ['CA', '94103', 'Turns 18', 256],
  ['NY', '10001', 'Turns 21', 512],
  ['TX', '78701', '18–24', 1024],
  ['IL', '60601', '25–54', 512],
  ['WA', '98101', '55–64', 256],
  ['MA', '02108', '65–85', 1024],
  ['FL', '33101', 'Turns 21', 256],
  ['CO', '80202', 'Turns 18', 512],
]
await testExtension(async ({ page, site, openPopup, closePopup, click, change, input, fill, wait }) => {
  await page.goto(site + '#brokerage')
  await page.locator('#brokerage').waitFor()
  for (const [i, [state, zip, age, pixels]] of scenarios.entries()) {
    await page.locator('button.reset').click()
    if (i % 2 === 0) await input('differentAddress').check()
    if (i % 3 === 0) await input('addContact').check()
    if (i % 2) await page.getByText('Find next issue').click()
    const method = ['auto', 'masked', 'international'][i % 3]
    await openPopup()
    await click('[title=Preferences]')

    await change('.pair label:last-child select', age)
    await change('.prefs > label select', state)
    await change('.pair:nth-of-type(2) label:first-child select', method)
    await change('.pair:nth-of-type(2) label:last-child select', String(pixels))
    await click('.prefs .primary')
    if (!i) {
      await click('.site-options summary')
      await click('[data-option=files]')
    }
    await fill()
    await closePopup()
    assert.equal(await input('homeZip').inputValue(), zip)
    assert.equal(await page.locator('#brokerage [type=radio][value=No]:checked').count(), 3)
    assert.equal(await input('consent').isChecked(), true)
    if (i % 3 === 0) assert.equal(await input('contactAdult').isChecked(), true)
    await wait(async () => !(await page.getByText('Checking file…').count()))
    const invalid = await page
      .locator('#brokerage [aria-invalid=true],#brokerage :invalid')
      .evaluateAll((els) => els.map((el) => el.name))
    assert.deepEqual(invalid, [], state + ' ' + age)
    assert.match(await page.locator('.tracker .count').innerText(), /^(\d+) \/ \1$/)
    const dob = await input('birthDate').inputValue()
    const today = await page.evaluate(() => new Date().toLocaleDateString('sv-SE'))
    const years =
      +today.substring(0, 4) - Number(dob.substring(0, 4)) - Number(today.slice(5) < dob.slice(5))
    if (age.startsWith('Turns')) {
      assert.equal(years, Number(age.slice(-2)))
      if (!today.endsWith('02-29')) assert.equal(today.slice(5), dob.slice(5))
    } else {
      const [min, max] = age.split('–').map(Number)
      assert(years >= min && years <= max)
    }
    for (const name of ['idFront', 'idBack'])
      assert.match(await input(name).locator('..').innerText(), new RegExp(pixels + ' × ' + pixels))
    console.log('PASS', state, age, pixels, method)
  }
  // Start with a profile that intentionally disagrees with the applicant's choices.
  await page.locator('button.reset').click()
  const dob = await input('birthDate').getAttribute('max')
  await input('birthDate').fill(dob)
  await input('differentAddress').check()
  await input('homeState').selectOption('Massachusetts')
  await input('mailingState').selectOption('Illinois')
  await input('annualIncome').fill('265000')
  await input('netWorth').fill('1850')
  await openPopup()
  await click('[title=Preferences]')
  await change('.pair label:last-child select', '55–64')
  await click('.prefs .primary')

  await fill()
  await closePopup()
  const values = async (...names) =>
    Object.fromEntries(await Promise.all(names.map(async (key) => [key, await input(key).inputValue()])))
  const unchanged = {
    birthDate: dob,
    homeState: 'Massachusetts',
    mailingState: 'Illinois',
    annualIncome: '265000',
    netWorth: '1850',
  }
  const expected = {
    ...unchanged,
    homeCity: 'Boston',
    mailingCity: 'Chicago',
    homeZip: '02108',
    mailingZip: '60601',
    incomeBand: '$250,000 or more',
    experienceYears: '0',
    yearsEmployed: '0',
    tradingFrequency: 'Never',
  }
  assert.deepEqual(await values(...Object.keys(expected)), expected)
  const { initialDeposit, liquidNetWorth } = await values('initialDeposit', 'liquidNetWorth')
  assert(+initialDeposit >= 100 && +initialDeposit <= +liquidNetWorth && +liquidNetWorth <= 1850)
  assert.equal(await page.locator('#brokerage [aria-invalid=true]').count(), 0)
  await openPopup()
  await click('[title="Undo last fill"]')
  await closePopup()
  assert.deepEqual(await values(...Object.keys(unchanged)), unchanged)
  assert.equal(await input('homeCity').inputValue(), '')
  assert.equal(await input('mailingCity').inputValue(), '')
  console.log('PASS partially completed application with conflicting generated profile and undo')
})
