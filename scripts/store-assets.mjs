// Capture the real playground and its Chrome side panel. Chrome exposes them as two targets.
import { testExtension } from '../tests/harness.mjs'
import { chromium } from 'playwright'
import sharp from 'sharp'
import { mkdir, copyFile } from 'node:fs/promises'
const out = 'docs/store/'
await mkdir(out, { recursive: true })
await copyFile('public/icons/128.png', out + 'icon.png')
const chrome = await chromium.launch({ channel: 'chromium' })
try {
  const p = await chrome.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' })
  await p.goto('http://127.0.0.1:4174/')
  await p.locator('.paper').waitFor()
  await p.evaluate(async () => {
    document.querySelector('.promise').prepend(document.querySelector('.brand'))
    await document.fonts.ready
  })
  await p.addStyleTag({
    content:
      '.hero{height:630px;width:1200px;max-width:none;padding:24px 52px;gap:5%}header,.actions,.note{display:none}.brand{margin-bottom:42px;font-size:32px}.brand img{width:44px;height:44px}.demo{padding-block:33px}.promise p{font-size:19px;margin-bottom:0}',
  })
  await p.screenshot({ path: 'site/preview.png' })
  await p.setViewportSize({ width: 440, height: 280 })
  await p.addStyleTag({
    content:
      '.hero{background:#2148d5;display:grid;place-items:center;width:440px;height:280px;color:white;padding:0}.demo,.promise p{display:none}.brand{font-size:31px;margin:0 0 22px}.brand img{background:white;border-radius:13px;padding:3px}h1{font-size:46px;line-height:1.1}h1 span{color:#fff}',
  })
  await sharp(await p.screenshot())
    .removeAlpha()
    .png()
    .toFile(out + 'promo.png')
} finally {
  await chrome.close()
}
await testExtension(
  async ({
    page,
    site,
    openPopup,
    closePopup,
    click,
    triggerAction,
    attach,
    wait,
    evaluate,
    rpc,
    fill,
  }) => {
    const has = async (selector) =>
      wait(() => evaluate('!!document.querySelector(' + JSON.stringify(selector) + ')'))
    const type = async (selector, text) => {
      await evaluate('document.querySelector(' + JSON.stringify(selector) + ').select()')
      await rpc('Input.insertText', { text })
    }
    const capture = async (name) => {
      await page.waitForTimeout(420)
      const { data } = await rpc('Page.captureScreenshot')
      const left = await page.screenshot(),
        right = Buffer.from(data, 'base64')
      await sharp({ create: { width: 1280, height: 800, channels: 3, background: '#fff' } })
        .composite([
          { input: left, left: 0, top: 0 },
          { input: right, left: 920, top: 0 },
        ])
        .removeAlpha()
        .png()
        .toFile(out + name + '.png')
    }
    await page.setViewportSize({ width: 920, height: 800 })
    await openPopup()
    await click('[title=Preferences]')
    await click('[data-mode=panel]')
    await has('.open-panel')
    await closePopup()
    await triggerAction()
    await attach('sidepanel')
    await has('.who')
    await rpc('Emulation.setDeviceMetricsOverride', {
      width: 360,
      height: 800,
      deviceScaleFactor: 1,
      mobile: false,
    })
    await fill()
    await capture('01-signup')
    await click('[title="Lock First name"]')
    await click('.picker[aria-label^="Type for Email"]')
    await has('.type-query input')
    await type('.type-query input', 'email')
    await capture('02-types')
    await page.goto(site + '#custom')
    await has('[title="Go to Tenant ID"]')
    await click('.picker[aria-label^="Type for Invitation code"]')
    await click('.type-meta button:last-child')
    await has('.custom-modes')
    await click('.custom-modes button:last-child')
    await type('[name=field-value]', 'QA-######')
    await click('.field-scope input')
    await capture('03-pattern')
    await click('.custom-editor .primary')
    await click('[title=Preferences]')
    await click('.group-link')
    await click('.new-group')
    await type('[name=groupName]', 'Workspace')
    for (const url of ['dev.example', 'staging.example']) {
      await type('[name=siteUrl]', url)
      await click('.add-site')
    }
    await capture('04-groups')
  },
  '1440x960',
)
