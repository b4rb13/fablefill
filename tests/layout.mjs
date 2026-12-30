import assert from 'node:assert/strict'
import { testExtension } from './harness.mjs'

await testExtension(async ({ page, openPopup, closePopup, fill, click, evaluate, shot, go }) => {
  const inspect = async (name) => {
    await page.waitForTimeout(180)
    const metrics = await evaluate(`(()=>{
      const bounds = s=>document.querySelector(s)?.getBoundingClientRect()
      return {
        width: innerWidth,height: innerHeight,
        overflow:document.documentElement.scrollWidth-innerWidth,
        bottom:bounds('footer')?.bottom,
        rows:bounds('.rows')?.height,
        action:bounds('.actions')?.bottom
      }
    })()`)
    console.log(name, metrics)
    await shot(name)
    assert(metrics.overflow <= 0)
    if (metrics.bottom) assert(metrics.bottom <= metrics.height + 1)
    if (metrics.action) {
      assert(metrics.action <= metrics.height + 1)
      assert(metrics.rows > 98)
    }
  }
  await openPopup()
  await inspect('signup-popup')
  await click('[title="Save person"]')
  await click('[title="New person"]')
  await click('[title="Saved people"]')
  await inspect('saved-people')
  await click('.saved button')
  await click('[title="Profile details"]')
  await inspect('profile-details')
  await click('.filters button:nth-child(2)')
  await inspect('profile-extended')
  await click('[title="Back"]')
  await click('[title="Preferences"]')
  await inspect('preferences')
  await click('[title="Back"]')
  await fill()
  await inspect('filled-form')
  await go('brokerage')
  await inspect('long-popup')
  await click('.site-options summary')
  await inspect('test-options')
  await click('[title="Find a field"]')
  await inspect('options-search')
  await click('[title="Close search"]')
  await click('[data-filter="locked"]')
  await inspect('no-locks')
  await closePopup()
  await page.setContent(
    '<form><label>This field has a deliberately long label so a developer can review line wrapping and verify that all controls stay within reach<input type="email"></label></form>',
  )
  await openPopup()
  await inspect('long-label')
  await closePopup()
  await page.setContent('<p>Empty page</p>')
  await openPopup()
  await inspect('no-form')
})
