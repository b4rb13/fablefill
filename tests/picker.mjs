import assert from 'node:assert/strict'
import { testExtension } from './harness.mjs'

await testExtension(
  async ({ page, openPopup, closePopup, click, go, evaluate, input, wait, rpc, shot, undo }) => {
    const key = async (key, code) => {
      for (const type of ['keyDown', 'keyUp'])
        await rpc('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: code })
    }
    const search = async (text) => {
      await evaluate('document.querySelector(".type-query input").select()')
      await rpc('Input.insertText', { text })
      await wait(() =>
        evaluate('document.querySelector(".type-query input")?.value===' + JSON.stringify(text)),
      )
      return evaluate(
        '[...document.querySelectorAll(".type-results [role=option]")].map(el=>el.dataset.kind)',
      )
    }
    const picker = '.picker[aria-label^="Type for Reference token"]'
    const open = async (selector) => {
      await click(selector)
      await wait(() => evaluate('document.activeElement.matches(".type-query input")'))
    }
    const checked = () =>
      evaluate('document.querySelector(".type-results [aria-selected=true]").dataset.kind')
    const dismissed = () => wait(() => evaluate('!document.querySelector(".type-menu")'))
    const fits = async () => {
      const box = await evaluate(`(()=>{
      const m=document.querySelector('.type-menu')
      const {x,y,right,bottom}=m.getBoundingClientRect()
      return {x,y,right,bottom,width:innerWidth,height:innerHeight, clipped:m.scrollWidth>m.clientWidth}
    })()`)
      assert(
        box.x >= 0 && box.y >= 0 && box.right <= box.width && box.bottom <= box.height && !box.clipped,
        JSON.stringify(box),
      )
    }
    await go('constraints')
    await shot('types-rows')
    await open(picker)
    await shot('types-all')
    await fits()
    assert.equal(await checked(), 'skip')
    for (const [query, kind] of Object.entries({
      DOB: 'birth',
      '+1': 'international',
      'PHONE 10': 'phoneDigits',
      'postal code': 'zip',
      ZIP: 'zip',
      surname: 'record.surname',
      'social security last four': 'last4',
      'E.164 phone': 'international',
      jobTitle: 'title',
      employee_id: 'record.employee_id',
      ssn4: 'last4',
      emial: 'email',
      'brith date': 'birth',
      phne: 'phone',
      '  annual   income  ': 'salary',
      ignore: 'skip',
      'tax id': 'ssn',
      UUID: 'uuid',
      'vIsa exp': 'visaExpiry',
    })) {
      const kinds = await search(query)
      assert.equal(kinds[0], kind, query + ' ' + kinds.slice(0, 4).join())
    }
    assert((await search('surname')).includes('last'))
    const phones = await search('phone')
    assert(phones.includes('international') && phones.includes('phoneDigits'))
    await shot('types-phone')
    await key('ArrowDown', 40)
    assert.equal(
      await evaluate(
        'document.getElementById(document.activeElement.getAttribute("aria-activedescendant")).dataset.kind',
      ),
      phones[1],
    )
    await key('ArrowUp', 38)
    assert.equal((await search('zzzxxy')).length, 0)
    await key('Enter', 13)
    await shot('types-none')
    await key('Escape', 27)
    await dismissed()
    await wait(() => evaluate('document.activeElement.matches(' + JSON.stringify(picker) + ')'))
    assert.equal(await input('ref').inputValue(), '')
    await key('ArrowDown', 40)
    await wait(() => evaluate('document.activeElement.matches(".type-query input")'))
    await search('uuid')
    await key('Enter', 13)
    await dismissed()
    await wait(() =>
      evaluate('document.querySelector(' + JSON.stringify(picker) + ').innerText==="UUID"'),
    )
    assert.equal(await input('ref').inputValue(), '')
    await click('[title="Fill Reference token"]')
    const id = await input('ref').inputValue()
    assert.equal(id.length, 36)
    assert.equal(await input('units').inputValue(), '')
    await closePopup()
    await openPopup()
    await open(picker)
    assert.equal(await checked(), 'uuid')
    await search('email')
    await shot('types-email')
    await click('[data-kind=email]')
    assert.equal(await input('ref').inputValue(), id)
    await open(picker)
    await search('uuid')
    await click('[data-kind=uuid]')
    await click('[title="New person"]')
    await click('[title="Replace Reference token"]')
    assert.equal((await input('ref').inputValue()).length, 36)
    assert.notEqual(await input('ref').inputValue(), id)
    assert.equal(await input('units').inputValue(), '')
    await undo()
    assert.equal(await input('ref').inputValue(), id)
    await open(picker)
    await click('[title="Forget rule"]')
    assert.equal(
      await evaluate('document.querySelector(' + JSON.stringify(picker) + ').innerText'),
      'Skip',
    )
    console.log(
      'PASS search ranking, aliases, spelling, navigation, mapping, one-field replacement and reset',
    )
    await go('uploads')
    await open('.picker[aria-label^="Type for Profile photo"]')
    assert.deepEqual(
      (await evaluate('[...document.querySelectorAll("[data-kind]")].map(el=>el.dataset.kind)')).sort(),
      ['avatar', 'pdf', 'skip'],
    )
    assert.deepEqual(await search('photo'), ['avatar'])
    await key('Escape', 27)
    await dismissed()
    await go('widgets')
    await open('.field:has(.picker[aria-label*="Date of Birth" i]) .picker')
    assert.equal(
      await evaluate(
        'document.querySelectorAll("[data-kind^=\'record.\'], [data-kind=ssn], [data-kind=password]").length',
      ),
      0,
    )
    await key('Escape', 27)
    await dismissed()
    await closePopup()
    await page.setContent(
      '<form><label>Contact<input type="email"></label><label>Current password<input type="password" autocomplete="current-password"></label></form>',
    )
    await openPopup()
    assert(await evaluate('document.querySelector(".field:last-child .picker").disabled'))
    await open('.picker')
    assert.equal(
      await evaluate('document.querySelectorAll("[data-kind=\'record.passport\']").length'),
      0,
    )
    console.log('PASS file, widget, protected and simulation-only picker limits')
  },
)
