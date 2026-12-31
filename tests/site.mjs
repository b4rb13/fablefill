import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { unzipSync } from 'fflate'

const base = process.env.SITE_URL || 'http://127.0.0.1:4173'
const { version } = JSON.parse(await readFile('package.json', 'utf8'))
const store = 'https://chromewebstore.google.com/detail/fablefill/nlonocgfcfkadnmbcbalabbbpjhmjjna'
const readme = await readFile('README.md', 'utf8')
assert.equal(readme.match(/<a href="([^"]+)"/)?.[1], store)
assert(readme.includes('https://fablefill.vercel.app/fablefill-' + version + '.zip'))
assert((await readFile('site/index.html', 'utf8')).includes('href="' + store + '"'))
const browser = await chromium.launch({ channel: 'chromium' })
try {
  const page = await browser.newPage({ baseURL: base, reducedMotion: 'reduce' })
  page.setDefaultTimeout(12000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push([r.status(), r.url()])
  })
  const load = async (path) => assert.equal((await page.goto(path)).status(), 200, path)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const next = button('Try a new person'),
    clear = button('Clear unlocked fields')
  const first = page.getByLabel('First name', { exact: true })
  const email = page.getByLabel('Email address', { exact: true })
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 875 })
    await load('/')
    await first.waitFor()
    await page.evaluate(() => document.fonts.ready)
    assert(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'overflow at ' + width,
    )
    await first.fill('Example')
    await clear.click()
    await button('Undo').click()
    await next.click()
    assert.equal(await first.inputValue(), 'Example')
    assert.match(await page.locator('[aria-live]').textContent(), /Noah Rivera.*Kept 1/)
    await button('Lock Email address').click()
    const kept = await email.inputValue()
    await next.click()
    assert.match(await page.locator('[aria-live]').textContent(), /Avery Brooks.*Kept 2/)
    assert.equal(await email.inputValue(), kept)
    await clear.click()
    assert.equal(await email.inputValue(), kept)
    assert(await clear.isDisabled())
    await button('Lock Email address').click()
    await clear.click()
    assert.equal(await email.inputValue(), '')
    await button('Fill sample form').click()
    assert.equal(await first.inputValue(), 'Maya')
    for (const section of ['.hero', '#install']) {
      const install = page.locator(section).getByRole('link', { name: 'Add to Chrome', exact: true })
      assert(await install.isVisible())
      assert.equal(await install.getAttribute('href'), store)
    }
    const navInstall = page.getByRole('link', { name: 'Install', exact: true })
    if (await navInstall.isVisible()) {
      await navInstall.click()
      assert.equal(new URL(page.url()).hash, '#install')
    }
    await page.locator('#install summary').click()
    assert(await page.getByRole('link', { name: 'Download v' + version + ' ZIP' }).isVisible())
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    console.log('PASS demo edits, locks, clear, undo and installation at', width)
  }
  assert.equal(await page.locator('a[href="https://github.com/sponsors/b4rb13"]').count(), 2)
  assert.equal(await page.locator('footer a[href="https://b4rb13.space"]').count(), 1)
  assert.equal(await page.locator('a[download]').getAttribute('href'), '/fablefill-' + version + '.zip')
  assert.match(
    await page.locator('a[download]').innerText(),
    new RegExp('v' + version.replaceAll('.', '\\.')),
  )
  const repo = 'https://github.com/b4rb13/fablefill'
  for (const [name, path] of [
    ['Release notes', 'releases/tag'],
    ['Source code', 'tree'],
  ]) {
    assert.equal(
      await page.getByRole('link', { name }).getAttribute('href'),
      repo + '/' + path + '/v' + version,
    )
  }
  const guide = page.locator('details').filter({ hasText: '203 profile fields' })
  await guide.locator('summary').click()
  assert.match(await guide.locator('p').innerText(), /Profile samples and Test SSNs/)
  const brokerage = page.locator('details').filter({ hasText: 'fill the brokerage application' })
  await brokerage.locator('summary').click()
  const steps = await brokerage.locator('p').innerText()
  assert.match(steps, /Profile samples, Attach sample files and Test SSNs/)
  assert.match(steps, /No \+ confirm.*51 checks.*61 checks.*Yes \+ confirm/)
  assert.equal(
    await page.getByRole('link', { name: /Brokerage onboarding/ }).getAttribute('href'),
    '/playground/#brokerage',
  )
  console.log('PASS versioned download, source, release notes, brokerage and Full profile walkthroughs')
  const response = await page.request.get('/fablefill-' + version + '.zip')
  assert(response.ok())
  const zip = unzipSync(await response.body())
  const manifest = JSON.parse(new TextDecoder().decode(zip['manifest.json']))
  assert.equal(manifest.version, version)
  assert(!manifest.host_permissions)
  for (const file of [
    'SOURCE.txt',
    'LICENSE.txt',
    'THIRD_PARTY_NOTICES.txt',
    'popup.html',
    'sidepanel.html',
    'fill.js',
    'background.js',
  ])
    assert(zip[file], file)
  console.log('PASS public download', version, Object.keys(zip).length, 'files')
  await page.setViewportSize({ width: 1280, height: 860 })
  await page.getByRole('link', { name: 'Open playground' }).click()
  await page.getByRole('heading', { name: 'Form playground' }).waitFor()
  const links = page.locator('nav a')
  assert.equal(await links.count(), 12)
  for (let i = 0; i < 12; i++) {
    const link = links.nth(i)
    await link.click()
    await page.locator('nav a[aria-current="page"]').and(link).waitFor()
    assert.match(new URL(page.url()).pathname, /^\/playground\/?$/)
    assert(await page.locator('form').count())
  }
  console.log('PASS playground navigation across all 12 forms')
  await load('/privacy')
  await page.getByRole('heading', { name: 'Privacy policy' }).waitFor()
  assert.deepEqual(errors, [])
  console.log('PASS privacy, sponsor and creator links on', base)
} finally {
  await browser.close()
}
