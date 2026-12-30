import assert from 'node:assert/strict'
import { testExtension } from './harness.mjs'

await testExtension(
  async ({
    page,
    site,
    worker,
    openPopup,
    closePopup,
    input,
    click,
    fill,
    wait,
    rpc,
    evaluate,
    shot,
    body,
  }) => {
    const local = new URL(site).origin,
      dev = 'https://dev-app.example'
    const markup =
      '<form name="qa"><label>Tenant ID<input name="tenant"></label><label>Code<input name="code"></label><label>Local data<input name="unique"></label></form>'
    await page.setContent(markup)
    await page.route(dev + '/**', (r) => r.fulfill({ contentType: 'text/html', body: markup }))
    const load = async (origin) => {
      await closePopup()
      if (origin === local) {
        await page.goto(site)
        await page.setContent(markup)
      } else await page.goto(dev + '/account')
      await openPopup()
    }
    const key = 'custom:' + local,
      ruleKey = 'rules:' + local
    const storage = (k) => worker.evaluate(async (k) => (await chrome.storage.local.get(k))[k], k)
    const library = async () => {
      await click('[title=Preferences]')
      await click('.preferences .filters button:nth-child(2)')
    }
    const back = () => click('[title=Back]')
    const open = async (label) => {
      await click('.picker[aria-label^="Type for ' + label + ' ·"]')
      await wait(() => evaluate('document.activeElement.matches(".type-query input")'))
    }
    const type = async (s, text) => {
      await evaluate('document.querySelector(' + JSON.stringify(s) + ').select()')
      await rpc('Input.insertText', { text })
    }
    const save = async () => {
      await click('.custom-editor .primary')
      await wait(() => evaluate('!document.querySelector("dialog[open]")'))
    }
    const globalToggle = '.field-scope input'
    const add = async (label, value, shared) => {
      await open(label)
      await click('.type-meta button:last-child')
      assert.equal(await evaluate('document.querySelector(".field-scope input").checked'), false)
      await type('[name=field-value]', value)
      if (shared) await click(globalToggle)
      await save()
    }
    // Simulate a 0.8 field with no explicit scope or migration.
    const legacy = { id: 'custom.legacy', name: 'Code', mode: 'pattern', value: 'QA-######' }
    await worker.evaluate(({ key, legacy }) => chrome.storage.local.set({ [key]: [legacy] }), {
      key,
      legacy,
    })
    await openPopup()
    await click('[title="Save person"]')
    await open('Code')
    await click('[data-kind="custom.legacy"]')
    await add('Tenant ID', 'tenant-042', true)
    await add('Local data', 'local-only', false)
    await fill()
    const code = await input('code').inputValue()
    assert.match(code, /^QA-\d{6}$/)
    const localRules = await storage(ruleKey)
    await library()
    await click('[aria-label="Edit Code"]')
    await click(globalToggle)
    assert.equal(await evaluate('document.querySelector("output").textContent'), code)
    await page.waitForTimeout(200)
    await shot('global-editor')
    await save()
    assert.deepEqual(await storage(ruleKey), localRules)
    assert.equal((await storage(key)).length, 1)
    assert.equal((await storage('custom:global')).length, 2)
    await shot('global-library')
    await load(dev)
    assert.equal(await evaluate('document.querySelectorAll(".picker[data-custom=true]").length'), 0)
    await click('[title="Saved people"]')
    await click('.saved button')
    for (const label of ['Tenant ID', 'Code']) {
      await open(label)
      await type('.type-query input', 'global')
      assert.equal(await evaluate('document.querySelectorAll("[role=option]").length'), 2)
      assert.doesNotMatch(await body(), /local-only|tenant-042/)
      if (label === 'Code') await shot('global-types')
      await click(
        '[data-kind="' + (await storage('custom:global')).find((f) => f.name === label).id + '"]',
      )
    }
    await fill()
    assert.equal(await input('tenant').inputValue(), 'tenant-042')
    assert.equal(await input('code').inputValue(), code)
    assert.equal(await input('unique').inputValue(), '')
    console.log(
      'PASS legacy promotion, local isolation, per-site mappings, shared fixed value and identical pattern for a saved person',
    )
    await library()
    await click('[aria-label="Edit Tenant ID"]')
    await type('[name=field-value]', 'tenant-043')
    await save()
    await load(local)
    await fill()
    assert.equal(await input('tenant').inputValue(), 'tenant-043')
    await library()
    await click('[aria-label="Edit Code"]')
    await click(globalToggle)
    assert.match(await body(), /removes mappings on all other sites/)
    await save()
    assert.deepEqual(await storage(ruleKey), localRules)
    assert.equal(Object.keys(await storage('rules:' + dev)).length, 1)
    await click('[aria-label="Delete Tenant ID"]')
    assert.match(await body(), /mappings on every site/)
    await click('.custom-delete button:last-child')
    assert.deepEqual(await storage('rules:' + dev), {})
    assert.equal(Object.keys(await storage(ruleKey)).length, 2)
    assert.deepEqual(await storage('custom:global'), [])
    await load(dev)
    await library()
    assert.equal(await evaluate('document.querySelectorAll(".custom-item").length'), 0)
    await back()
    console.log(
      'PASS edit shared field from dev, demote and delete across origins, preserving unrelated local rules',
    )
  },
)
