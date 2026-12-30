import assert from 'node:assert/strict'
import { testExtension } from './harness.mjs'

await testExtension(
  async ({
    page,
    worker,
    site,
    openPopup,
    closePopup,
    go,
    click,
    fill,
    input,
    evaluate,
    wait,
    rpc,
    body,
    shot,
  }) => {
    const name = '[name=field-name]',
      value = '[name=field-value]'
    const save = 'dialog .primary'
    const picker = (label) => '.picker[aria-label^="Type for ' + label + ' ·"]'
    const numberOfTypes = () => evaluate('document.querySelectorAll(".custom-item").length')
    const preview = () => evaluate('document.querySelector(".custom-preview output").textContent')
    const type = async (selector, text) => {
      await evaluate('document.querySelector(' + JSON.stringify(selector) + ').select()')
      await rpc('Input.insertText', { text })
      await wait(() =>
        evaluate(
          'document.querySelector(' + JSON.stringify(selector) + ').value===' + JSON.stringify(text),
        ),
      )
    }
    const open = async (label) => {
      await click(picker(label))
      await wait(() => evaluate('document.activeElement.matches(".type-query input")'))
    }
    const library = async () => {
      await click('[title=Preferences]')
      await click('.preferences .filters button:nth-child(2)')
    }
    const closeLibrary = () => click('[title=Back]')
    const newField = async (label) => {
      await open(label)
      await click('.type-meta button:last-child')
      await wait(() => evaluate('!!document.querySelector("dialog[open]")'))
      assert.equal(await evaluate('document.querySelector("[name=field-name]").value'), label)
    }
    const codes = async (expected) => {
      assert.equal(await input('invitation').inputValue(), expected)
      assert.equal(await input('confirmInvitation').inputValue(), expected)
      assert.equal(await input('tenantId').inputValue(), 'tenant-042')
    }
    const rules = async () =>
      worker.evaluate(
        async (origin) => (await chrome.storage.local.get('rules:' + origin))['rules:' + origin],
        new URL(site).origin,
      )
    await go('custom')
    await newField('Tenant ID')
    await type(value, 'tenant-042')
    await page.waitForTimeout(200)
    await shot('custom-fixed')
    await click(save)
    assert.equal(await input('tenantId').inputValue(), '')
    await newField('Invitation code')
    await click('.custom-modes button:last-child')
    await type(value, 'QA-')
    assert(await evaluate('document.querySelector("dialog .primary").disabled'))
    await type(value, 'QA-######')
    const sample = await preview()
    assert.match(sample, /^QA-[0-9]{6}$/)
    await page.waitForTimeout(200)
    await shot('custom-pattern')
    await click(save)
    await open('Confirm invitation code')
    await type('.type-query input', 'invittion')
    assert.equal(
      await evaluate('document.querySelector("[role=option] span").innerText'),
      'Invitation code',
    )
    await shot('custom-picker')
    await click('[role=option]')
    assert.equal(await input('invitation').inputValue(), '')
    const originalRules = await rules()
    assert.equal(Object.keys(originalRules).length, 3)
    assert.equal(new Set(Object.values(originalRules)).size, 2)
    await closePopup()
    await page.reload()
    await input('tenantId').waitFor()
    await openPopup()
    await click('[title="Save person"]')
    await fill()
    await codes(sample)
    assert.deepEqual(await page.locator('.rules li:not(.ok)').allTextContents(), [])
    await shot('custom-filled')
    await page.screenshot({ path: 'test-results/custom-playground.png', fullPage: true })
    await click('.refill')
    await codes(sample)
    await click('[title="Profile details"]')
    await click('.details .person .secondary')
    await closeLibrary()
    await click('.refill')
    await codes(sample)
    await click('[title="New person"]')
    await click('.refill')
    const next = await input('invitation').inputValue()
    assert.notEqual(next, sample)
    await codes(next)
    await click('[title="Saved people"]')
    await click('.saved button')
    await click('.refill')
    await codes(sample)
    console.log(
      'PASS fixed value, live pattern preview, picker, confirmations, reload, refill, new email, new and saved people',
    )
    await library()
    assert.equal(await numberOfTypes(), 2)
    await page.waitForTimeout(200)
    await shot('custom-library')
    await click('[aria-label="Edit Invitation code"]')
    await type(name, 'tenant id ')
    assert(await evaluate('document.querySelector("dialog .primary").disabled'))
    await type(name, 'Invite reference')
    await click(save)
    assert.deepEqual(await rules(), originalRules)
    await closeLibrary()
    assert.equal(
      await evaluate('document.querySelectorAll(".picker[title^=\\"Invite reference\\"]").length'),
      2,
    )
    await click('.refill')
    await codes(sample)
    await library()
    await click('.custom-library .primary')
    await type(name, 'Branch')
    await click('.custom-modes button:last-child')
    await type(value, '\\#-??-#*-\\?\\*\\\\')
    const branch = await preview()
    assert.match(branch, /^#-[A-Z]{2}-[0-9][A-Z0-9]-\?\*\\$/)
    await click(save)
    assert.equal(await numberOfTypes(), 3)
    await click('[aria-label="Delete Invite reference"]')
    await click('.custom-delete button')
    assert.equal(await numberOfTypes(), 3)
    await click('[aria-label="Delete Invite reference"]')
    await click('.custom-delete button:last-child')
    assert.equal(await numberOfTypes(), 2)
    assert.equal(Object.keys(await rules()).length, 1)
    await closeLibrary()
    await codes(sample)
    await closePopup()
    console.log(
      'PASS duplicate names, editing without breaking saved rules, pattern escaping, delete confirmation and mapping cleanup',
    )

    await page.setContent(
      '<form><label>Workspace<input name="workspace"></label><label>Bad fit<input pattern="[0-9]{3}" name="bad"></label><label>SSN<input name="ssn"></label><label>New password<input autocomplete="new-password" type="password"></label><label>Attachment<input type="file"></label></form>',
    )
    await openPopup()
    for (const label of ['Workspace', 'Bad fit']) {
      await open(label)
      await type('.type-query input', 'custom pattern')
      await click('[role=option]')
    }
    await click('[title="Fill Workspace"]')
    assert.equal(await input('workspace').inputValue(), branch)
    await click('[title="Fill Bad fit"]')
    assert.equal(await input('bad').inputValue(), '')
    await click('details:has(.issues) summary')
    assert.match(await body(), /No value fits/)
    for (const label of ['SSN', 'New password', 'Attachment']) {
      await open(label)
      assert(!(await evaluate('!!document.querySelector("[data-kind^=\\"custom.\\"]")')))
      assert.doesNotMatch(await body(), /New type/)
      await click(picker(label))
    }
    await library()
    await click('.preferences .filters button:first-child')
    await click('.rules button')
    await click('.preferences .filters button:nth-child(2)')
    assert.equal(await numberOfTypes(), 2)
    await closePopup()
    await page.route('https://custom.example/**', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<form><label>Workspace<input name="workspace"></label></form>',
      }),
    )
    await page.goto('https://custom.example/form')
    await openPopup()
    await open('Workspace')
    assert(!(await evaluate('!!document.querySelector("[data-kind^=\\"custom.\\"]")')))
    await click(picker('Workspace'))
    await library()
    assert.equal(await numberOfTypes(), 0)
    assert.doesNotMatch(await body(), /tenant-042|Branch/)
    console.log(
      'PASS custom constraints, restricted controls, independent clear rules and per-origin isolation',
    )
  },
)
