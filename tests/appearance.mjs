import assert from 'node:assert/strict'
import { testExtension } from './harness.mjs'

await testExtension(
  async ({
    page,
    openPopup,
    closePopup,
    click,
    change,
    evaluate,
    worker,
    shot,
    fill,
    input,
    wait,
    rpc,
  }) => {
    const general = '.preferences .filters button:first-child'
    const customize = '.preferences .filters button:last-child'
    const open = async () => {
      await click('[title=Preferences]')
      await click(customize)
    }
    const choose = (name, value) => click('input[name="' + name + '"][value="' + value + '"]')
    const appearance = () =>
      evaluate(
        '(()=>{const {theme,style}=document.querySelector(".popup").dataset; return {theme,style}})()',
      )
    const active = () =>
      worker.evaluate(async () => Object.values(await chrome.storage.session.get())[0].profile.id)
    const geometry = async () => {
      const box = await evaluate(`(()=>{
      const bounds = s => document.querySelector(s)?.getBoundingClientRect()
      return {
        overflow:document.documentElement.scrollWidth-innerWidth,
        action:bounds('.actions')?.bottom,
        preview:bounds('.appearance p')?.bottom,
        row:bounds('.field').height,
        height:innerHeight,
        background: getComputedStyle(document.querySelector(".popup")).backgroundColor,
      }
    })()`)
      assert(box.overflow <= 0)
      assert((box.action ?? box.preview) <= box.height, JSON.stringify(box))
      return box
    }
    await openPopup()
    assert.deepEqual(await appearance(), { theme: 'Light', style: 'Regular' })
    await fill()
    await click('[title="Lock First name"]')
    await click('.autoRefill input')
    await click('.refillRow input')
    const person = await active()
    const email = await input('email').inputValue()
    await page.evaluate(() => {
      document.documentElement.dataset.changes = '0'
      document.addEventListener('input', () => document.documentElement.dataset.changes++)
    })
    await click('[title=Preferences]')
    await change('.prefs > label select', 'WA')
    await click(customize)
    await shot('appearance')
    await click(general)
    assert.equal(await evaluate('document.querySelector(".prefs > label select").value'), 'WA')
    await click(customize)
    const palettes = new Set()
    const heights = new Map()
    for (const theme of ['Light', 'Dark', 'Sage', 'Dusk']) {
      await choose('theme', theme)
      for (const style of ['Regular', 'Minimal', 'Rounded']) {
        await choose('style', style)
        assert.deepEqual(await appearance(), { theme, style })
        await geometry()
        if (theme === 'Dusk' && style === 'Rounded') await shot('appearance-dusk')
        await click('[title=Back]')
        const box = await geometry()
        palettes.add(box.background)
        heights.set(style, box.row)
        assert.equal(await evaluate('document.querySelectorAll(".lock[aria-pressed=true]").length'), 1)
        assert.equal(await active(), person)
        assert.equal(await input('email').inputValue(), email)
        assert.equal(await page.locator('html').getAttribute('data-changes'), '0')
        if (
          (theme === 'Light' && style === 'Regular') ||
          (theme === 'Dark' && style === 'Minimal') ||
          (theme === 'Sage' && style === 'Rounded') ||
          (theme === 'Dusk' && style === 'Regular')
        )
          await shot(theme.toLowerCase() + '-' + style.toLowerCase())
        await open()
      }
    }
    assert.equal(palettes.size, 4)
    assert(
      heights.get('Minimal') < heights.get('Regular') && heights.get('Rounded') > heights.get('Regular'),
    )
    console.log(
      'PASS all 12 appearances, live preview, unsaved general settings and no profile, lock or form changes',
    )
    await closePopup()
    await openPopup()
    assert.deepEqual(await appearance(), { theme: 'Dusk', style: 'Rounded' })
    assert.equal(await active(), person)
    await click('[title="Profile details"]')
    await shot('appearance-profile')
    await click('[title=Back]')
    await page.route('https://appearance.example/**', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<form><label>Email<input type="email"></label></form>',
      }),
    )
    await closePopup()
    await page.goto('https://appearance.example/')
    await openPopup()
    assert.deepEqual(await appearance(), { theme: 'Dusk', style: 'Rounded' })
    await open()
    await evaluate('document.querySelector("[name=style]:checked").focus()')
    for (const type of ['keyDown', 'keyUp'])
      await rpc('Input.dispatchKeyEvent', {
        type,
        key: 'ArrowLeft',
        code: 'ArrowLeft',
        windowsVirtualKeyCode: 37,
      })
    await wait(async () => (await appearance()).style === 'Minimal')
    await closePopup()
    await openPopup()
    assert.deepEqual(await appearance(), { theme: 'Dusk', style: 'Minimal' })
    console.log('PASS reopen, cross-site persistence and native keyboard navigation')
    await closePopup()
    await worker.evaluate(() =>
      chrome.storage.local.set({ appearance: { theme: 'unsupported', style: 'Minimal' } }),
    )
    await openPopup()
    assert.deepEqual(await appearance(), { theme: 'Light', style: 'Minimal' })
    console.log('PASS unknown theme falls back independently')
  },
)
