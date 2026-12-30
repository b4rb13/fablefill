import { testExtension } from './harness.mjs'
import assert from 'node:assert/strict'
import sharp from 'sharp'

await testExtension(
  async ({
    page,
    site,
    out,
    openPopup,
    closePopup,
    waitClosed,
    click,
    input,
    fill,
    undo,
    change,
    wait,
    shot,
    evaluate,
  }) => {
    const errors = () =>
      page.locator('#brokerage [aria-invalid=true]').evaluateAll((els) => els.map((e) => e.name))
    const get = (name) => input(name).inputValue()
    const count = () => page.locator('.tracker .count').innerText()
    const control = (name, value) => input(name).and(page.locator('[value="' + value + '"]'))
    const setDisclosures = async (value) => {
      for (const name of ['brokerAffiliation', 'politicallyExposed', 'controlPerson'])
        await control(name, value).check()
    }
    const review = page.locator('.broker-review')
    const check = async (name) => {
      assert.deepEqual(await errors(), [], name)
      const [valid, total] = (await count()).split(' / ')
      if (valid !== total)
        console.log(
          await page.locator('#brokerage :invalid').evaluateAll((els) => els.map((el) => el.name)),
        )
      assert.equal(valid, total, name)
      console.log('PASS', name, valid + '/' + total)
    }
    const currentReviews = () => page.locator('#brokerage .control small.error').allTextContents()
    const requests = []
    await page.goto(site + '#brokerage')
    await page.locator('#brokerage').waitFor()
    page.on('request', (req) => requests.push(req.url()))
    await page.getByText('Find next issue').click()
    assert.equal(await page.evaluate(() => document.activeElement.name), 'firstName')
    await page.locator('button.reset').click()
    await input('differentAddress').check()
    await input('addContact').check()
    await openPopup()
    await click('.site-options summary')
    await change('.answer select', 'Manual')
    await click('[data-option=ssn]')
    await fill()
    for (const name of ['ssn', 'ssnLast4', 'proofAddress', 'idFront', 'idBack'])
      assert.equal(await get(name), '', name)
    assert.equal(await page.locator('input[type=radio]:checked').count(), 0)
    assert.equal(await input('consent').isChecked(), false)
    assert.equal(await input('contactAdult').isChecked(), false)
    assert.notEqual(await get('email'), await get('trustedEmail'))
    assert.notEqual(await get('mobile'), await get('trustedPhone'))
    assert.notEqual(await get('homeStreet'), await get('mailingStreet'))
    assert.notEqual(await get('employerAddress'), await get('homeStreet'))
    assert.ok(await get('homeCity'))
    assert.ok(await get('mailingCity'))
    assert.deepEqual(await errors(), [])
    console.log('PASS protected controls, alternate mailing, employer and trusted contact')
    await click('[data-option=ssn]')
    await click('[data-option=files]')
    await fill()
    await click('[data-filter="review"]')
    assert.equal(await evaluate('document.querySelectorAll(".field").length'), 5)
    assert.equal(await evaluate('document.querySelectorAll(".field .picker:disabled").length'), 5)
    await shot('attention')
    await closePopup()
    await openPopup()
    await click('.site-options summary')
    assert.equal(await evaluate('document.querySelector("[data-option=files]").checked'), true)
    await change('.answer select', 'Yes')
    await fill()
    assert.equal(await page.locator('#brokerage input[type=radio][value=Yes]:checked').count(), 3)
    assert(await input('contactAdult').isChecked())
    assert(await input('consent').isChecked())
    await undo()
    assert.equal(await page.locator('#brokerage input[type=radio]:checked').count(), 0)
    assert.equal(await input('contactAdult').isChecked(), false)
    assert.equal(await input('firmName').count(), 0)
    await fill()
    await closePopup()
    await page.waitForTimeout(250)
    await check('all optional branches')
    await page.getByRole('button', { name: 'Review application' }).first().click()
    await review.waitFor()
    assert(!(await review.innerText()).includes('000-00-0000'))
    await page.screenshot({ path: out + '/brokerage-review.png' })
    const proof = await input('proofAddress').evaluate(async (el) =>
      Array.from(new Uint8Array(await el.files[0].arrayBuffer())),
    )
    await review.getByText('Reject proof of address').click()
    assert.equal(await get('proofAddress'), '')
    assert.ok(await get('firmLetter'))
    assert.match((await currentReviews()).join(' '), /rejection/)
    await input('proofAddress').setInputFiles({
      name: 'renamed.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from(proof),
    })
    await wait(async () => /That PDF was rejected/.test((await currentReviews()).join(' ')))
    await input('proofAddress').setInputFiles([])
    await openPopup()
    await fill()
    await closePopup()
    await check('resubmission with a single replacement')
    const prior = await get('initialDeposit')
    await page.getByText('Introduce four errors').click()
    assert.deepEqual(await errors(), ['ssnLast4', 'confirmEmail', 'homeZip', 'initialDeposit'])
    await openPopup()
    await click('[data-filter="review"]')
    assert.equal(await evaluate('document.querySelectorAll(".field").length'), 4)
    await click('[title="Find a field"]')
    await evaluate(`(()=>{
    const el=document.querySelector('.search input')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'deposit')
    el.dispatchEvent(new Event('input',{bubbles:true}))
  })()`)
    await wait(() => evaluate('document.querySelectorAll(".field").length===1'))
    await shot('field-search')
    await evaluate('document.querySelector(".field .locate").click()')
    await wait(() => page.evaluate(() => document.activeElement.name === 'initialDeposit'))
    await waitClosed()
    await input('initialDeposit').fill('600')
    await page.getByText('Restore test values').click()
    assert.equal(await get('initialDeposit'), '600')
    await input('initialDeposit').fill(prior)
    await check('find, filter and locate errors, restore without erasing edits')
    await setDisclosures('No')
    await input('differentAddress').uncheck()
    await input('addContact').uncheck()
    for (const name of [
      'firmName',
      'stockSymbol',
      'firmLetter',
      'publicRole',
      'trustedEmail',
      'mailingStreet',
    ])
      assert.equal(await input(name).count(), 0)
    await check('optional sections removed')
    await control('brokerAffiliation', 'Yes').check()
    assert.equal(await get('firmName'), '')
    assert.equal(await get('firmLetter'), '')
    await control('brokerAffiliation', 'No').check()
    await page.locator('.broker-bottom button').click()
    assert.doesNotMatch(
      await review.innerText(),
      /Firm letter|Ticker symbol|Contact phone|Mailing street/,
    )
    await review.getByText('Finish simulation').click()
    await page.locator('.broker-intro [role=status]').waitFor()

    const changeAndCheck = async (name, bad) => {
      const before = await get(name)
      await input(name).fill(bad)
      assert((await errors()).includes(name), name + ' should reject ' + bad)
      await input(name).fill(before)
      assert.deepEqual(await errors(), [])
    }
    const max = await input('birthDate').getAttribute('max')
    const nextDay = new Date(max + 'T00:00:00Z')
    nextDay.setUTCDate(nextDay.getUTCDate() + 1)
    await changeAndCheck('birthDate', nextDay.toISOString().slice(0, 10))
    await changeAndCheck('ssnLast4', '0001')
    await changeAndCheck('confirmEmail', 'different@example.com')
    await changeAndCheck('homeZip', '00000')
    await changeAndCheck('homeStreet', 'P.O. Box 12')
    await changeAndCheck('liquidNetWorth', String(+(await get('netWorth')) + 1))
    await changeAndCheck('initialDeposit', String(+(await get('liquidNetWorth')) + 100))
    await changeAndCheck('initialDeposit', '2456')
    await changeAndCheck('experienceYears', '92')
    const oldIncome = await get('annualIncome'),
      oldBand = await get('incomeBand')
    for (const [income, band] of [
      [49999, 1],
      [50000, 2],
      [99999, 2],
      [100000, 3],
      [249999, 3],
      [250000, 4],
    ]) {
      await input('annualIncome').fill(String(income))
      await input('incomeBand').selectOption({ index: band })
      assert.deepEqual(await errors(), [])
      await input('incomeBand').selectOption({ index: band === 1 ? 2 : 1 })
      assert.deepEqual(await errors(), ['incomeBand'])
    }
    await input('annualIncome').fill(oldIncome)
    await input('incomeBand').selectOption(oldBand)
    console.log('PASS cross-field errors, deposit steps, six band edges and one day underage')
    for (const [status, field] of [
      ['Retired', 'retirementYear'],
      ['Student', 'schoolName'],
      ['Unemployed', null],
      ['Self-employed', 'employerName'],
    ]) {
      await input('employmentStatus').selectOption(status)
      if (field !== 'employerName') assert.equal(await input('employerName').count(), 0)
      if (field) {
        await openPopup()
        await fill()
        await closePopup()
        assert.ok(await get(field), field)
      }
      await check(status)
    }
    async function invalidFile(field, file, pattern) {
      await input(field).setInputFiles(file)
      await wait(async () => pattern.test((await currentReviews()).join(' ')))
    }
    const image = async (size) =>
      sharp({ create: { width: size, height: size, channels: 3, background: 'blue' } })
        .jpeg()
        .toBuffer()
    await invalidFile(
      'proofAddress',
      { name: 'misleading.pdf', mimeType: 'application/pdf', buffer: Buffer.from('not a document') },
      /PDF with/,
    )
    await invalidFile(
      'proofAddress',
      { name: 'large.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(2 * 1024 * 1024 + 1) },
      /too large/,
    )
    await invalidFile(
      'idBack',
      { name: 'bad.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('renamed text') },
      /JPEG image/,
    )
    await invalidFile(
      'idBack',
      { name: 'small.jpg', mimeType: 'image/jpeg', buffer: await image(255) },
      /dimensions/,
    )
    const same = { name: 'test.jpg', mimeType: 'image/jpeg', buffer: await image(256) }
    await input('idFront').setInputFiles(same)
    await invalidFile('idBack', { ...same, name: 'renamed.jpg' }, /different file/)
    await page.locator('#section-documents').scrollIntoViewIfNeeded()
    await page.screenshot({ path: out + '/brokerage-files.png' })
    console.log('PASS corrupted, oversized, undersized and repeated file checks')
    await page.locator('button.reset').click()
    assert.equal(await count(), '0 / 37')
    await openPopup()
    await click('.site-options summary')
    await change('.answer select', 'No')
    await click('[title=Preferences]')
    await change('.pair label:last-child select', 'Turns 18')
    await change('.prefs > label select', 'MA')
    await click('.prefs .primary')
    await fill()
    await closePopup()
    assert.equal(await get('birthDate'), max)
    assert.equal(await get('homeZip'), '02108')
    assert.equal(await get('experienceYears'), '0')
    assert.equal(await get('yearsEmployed'), '0')
    await setDisclosures('No')
    await input('consent').check()
    await check('18th birthday, leading-zero ZIP, and zero years in role')
    await input('firstName').fill('Anne-Marie')
    await openPopup()
    await click('[title=Preferences]')
    await change('.prefs > label select', 'WA')
    await click('.prefs .primary')
    await click('.refill')
    await closePopup()
    await page.waitForTimeout(500)
    assert.equal(await get('firstName'), 'Anne-Marie')
    assert.equal(await get('homeCity'), 'Seattle')
    await check('profile replacement and asynchronously loaded cities')
    await openPopup()
    await undo()
    await closePopup()
    await page.waitForTimeout(500)
    assert.equal(await get('homeCity'), 'Boston')
    await check('undo profile replacement')
    for (const width of [320, 390, 760, 820, 1051, 1360]) {
      await page.setViewportSize({ width, height: 900 })
      await page.evaluate(() => scrollTo(0, 0))
      await page.waitForTimeout(250)
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        width + ' layout',
      )
      await page.screenshot({ path: out + '/brokerage-' + width + '.png' })
      if (width === 390) {
        const expand = page.getByRole('button', { name: 'Sections', exact: true })
        await expand.click()
        await page.getByRole('button', { name: 'Employment', exact: true }).click()
        assert.equal(await page.evaluate(() => document.activeElement.id), 'section-work')
        await expand.click()
        await page.locator('.tracker .primary').click()
        await review.waitFor()
        assert(await review.evaluate((el) => el.scrollWidth <= el.clientWidth))
        await review.getByText('Edit', { exact: true }).first().click()
        assert.equal(await page.evaluate(() => document.activeElement.id), 'section-identity')
      }
    }
    assert.deepEqual(requests, [])
    console.log('PASS six layout widths, mobile navigation and no network requests during application')
  },
)
