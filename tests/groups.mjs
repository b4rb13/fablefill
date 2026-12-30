import assert from 'node:assert/strict'
import { testExtension } from './harness.mjs'

await testExtension(
  async ({
    page,
    site,
    click,
    openPopup,
    closePopup,
    evaluate,
    wait,
    shot,
    rpc,
    chooseType,
    worker,
    input,
    fill,
    body,
  }) => {
    const dev = 'https://dev.example',
      stage = 'https://staging.example'
    const local = new URL(site).origin
    const form =
      '<form name="workspace"><label>Code<input name="ref"></label><label>Team<input name="team"></label><label>Private<input name="private"></label></form>'
    await page.route('https://*.example*/**', (r) => r.fulfill({ contentType: 'text/html', body: form }))
    const load = async (origin) => {
      await closePopup()
      await page.goto(origin + '/app')
      if (origin === local) await page.setContent(form)
      await openPopup()
    }
    const type = async (s, text) => {
      await evaluate('document.querySelector(' + JSON.stringify(s) + ').select()')
      await rpc('Input.insertText', { text })
    }
    const open = async () => {
      await click('[title=Preferences]')
      await click('.group-link')
    }
    const back = () => click('[title=Back]')
    const current = async (label) =>
      evaluate(
        'document.querySelector(' +
          JSON.stringify('.picker[aria-label^="Type for ' + label + ' ·"]') +
          ').textContent',
      )
    const add = async (label, shared) => {
      await click('.picker[aria-label^="Type for ' + label + ' ·"]')
      await click('.type-meta button:last-child')
      await type('[name=field-value]', shared ? 'tenant-44' : 'local-only')
      if (shared) await click('.field-scope input')
      await click('.custom-editor .primary')
    }
    await load(dev)
    await chooseType('Code', 'email')
    await load(local)
    await chooseType('Code', 'uuid')
    await add('Team', true)
    await add('Private', false)
    await click('[title=Preferences]')
    assert.equal(
      await evaluate('document.querySelector(".sponsor").href'),
      'https://github.com/sponsors/b4rb13',
    )
    await click('.group-link')
    await click('.new-group')
    await type('[name=groupName]', 'Workspace')
    for (const invalid of [
      '*.example',
      'ftp://dev.example',
      'https://a:b@host.example',
      'https://dev.example/*',
      local,
    ]) {
      await type('[name=siteUrl]', invalid)
      assert(await evaluate('document.querySelector(".add-site").disabled'), invalid)
    }
    for (const url of [dev + '/project?detail=123', 'staging.example']) {
      await type('[name=siteUrl]', url)
      await click('.add-site')
    }
    await shot('group-create')
    await click('.groups .primary')
    await shot('groups')
    const groups = async () =>
      worker.evaluate(async () => (await chrome.storage.local.get('siteGroups')).siteGroups)
    assert.deepEqual((await groups())[0].sites, [local, dev, stage])
    await load(dev)
    assert.equal(await current('Code'), 'UUID')
    assert.equal(await current('Team'), 'Team')
    await fill()
    assert.equal(await input('team').inputValue(), 'tenant-44')
    assert.equal(await input('private').inputValue(), '')
    assert.equal((await input('ref').inputValue()).length, 36)
    await chooseType('Code', 'company')
    await load(stage)
    assert.equal(await current('Code'), 'Company')
    await load(local)
    assert.equal(await current('Code'), 'Company')
    await fill()
    assert.equal(await input('private').inputValue(), 'local-only')
    await load('https://dev.example:1234')
    assert.equal(await current('Code'), 'Skip')
    await open()
    await click('.join')
    await back()
    assert.equal(await current('Code'), 'Company')
    console.log(
      'PASS exact origins, port isolation, shared built-in and global rules, private values, member join',
    )
    await load(stage)
    await open()
    await click('.group-entry button')
    await click('[title="Remove https://dev.example"]')
    await click('.groups .primary')
    await load(dev)
    assert.equal(await current('Code'), 'Email')
    await load(local)
    await click('[title=Preferences]')
    await click('.filters button:nth-child(2)')
    await click('[aria-label="Edit Team"]')
    await click('.field-scope input')
    await click('dialog .primary')
    await back()
    assert.equal(await current('Team'), 'Team')
    await load(stage)
    assert.notEqual(await current('Team'), 'Team')
    await open()
    await click('.group-entry button')
    await click('.groups > .warn')
    await click('.custom-delete button:last-child')
    assert.deepEqual(await groups(), [])
    await load(local)
    assert.equal(await current('Code'), 'UUID')
    console.log(
      'PASS site removal restores old rules, demotion stops sharing and group deletion restores standalone maps',
    )
  },
  '1440x960',
)
