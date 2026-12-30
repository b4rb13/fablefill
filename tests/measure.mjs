import assert from 'node:assert/strict'
import { testExtension } from './harness.mjs'
import { writeFile } from 'node:fs/promises'

await testExtension(
  async ({
    page,
    site,
    out,
    openPopup,
    closePopup,
    click,
    change,
    input,
    fill,
    body,
    worker,
    shot,
    evaluate,
  }) => {
    const version = await worker.evaluate(() => chrome.runtime.getManifest().version)
    const all = process.env.TEST_ANSWERS === 'Yes'
    const run = version + (all ? '-yes' : '')
    await page.goto(site + '#brokerage')
    await page.locator('#brokerage').waitFor()
    await page.screenshot({ path: out + '/brokerage-' + run + '.png' })
    await input('addContact').check()
    await input('differentAddress').check()
    await page.evaluate(() => scrollTo(0, 0))
    await openPopup()
    if (await evaluate('!!document.querySelector("[data-option=files]")')) {
      await click('.site-options summary')
      if (all) await change('.answer select', 'Yes')
      await click('[data-option=files]')
    } else {
      await click('.sandbox')
      await click('.toggle input')
      await click('[title=Back]')
      await click('.toggle input')
    }
    const start = Date.now()
    await fill()
    console.log(version, 'duration', Date.now() - start)
    await shot('report-' + run)
    console.log((await body()).split('Updated').at(-1))
    await closePopup()
    await page.waitForTimeout(450)
    const report = await page.evaluate(() => {
      const form = document.querySelector('#brokerage')
      const invalid = [],
        empty = [],
        automatic = [],
        manual = [],
        answered = []
      for (const el of form.querySelectorAll('input,select')) {
        if (!el.required) continue
        if (el.type === 'radio' || el.type === 'checkbox') {
          if (!manual.includes(el.name)) manual.push(el.name)
          if (el.checked) answered.push(el.name)
        } else if (!el.value) empty.push(el.name)
        else if (el.getAttribute('aria-invalid') === 'true') invalid.push(el.name)
        else automatic.push(el.name)
      }
      return {
        count: document.querySelector('.tracker .count').innerText,
        automatic: automatic.length,
        manual,
        answered,
        empty,
        invalid,
      }
    })
    console.log(report)
    if (all) {
      assert.equal(report.count, '61 / 61')
      assert.deepEqual(report.empty, [])
      assert.deepEqual(report.invalid, [])
      assert.equal(report.answered.length, 5)
    }
    await writeFile(out + '/report-' + run + '.json', JSON.stringify(report, null, 2))
  },
)
