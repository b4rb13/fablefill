# Fablefill playground guide

Fablefill fills development forms with a consistent synthetic US profile. It runs on demand, keeps preferences in Chrome and never presses Submit. Use only fictional data and test environments. Pages may still autosave or upload as soon as an input changes.

## Install locally

1. In Chrome open `chrome://extensions` and enable **Developer mode**.
2. Select **Load unpacked**. Choose **dist/chrome-mv3** inside this project, the folder containing `manifest.json`. On macOS, press **⌘⇧G** in the folder chooser to paste the path.
3. Pin **Fablefill** in Chrome's Extensions menu. Open the [local playground](http://127.0.0.1:5173/).
4. On **Account signup**, open the blue F icon and choose **Fill empty fields**. Expect six green checks. Choose **Validate form** to confirm.

If the playground is offline, run `npm run preview` here after building. The extension works independently of that server. To update it after a rebuild, click **Reload** in `chrome://extensions` and refresh the test page. When updating a copy installed from the ZIP, extract the new ZIP first and load the folder that contains the new manifest.

## Fill alongside the page

In **Preferences → General → Open Fablefill in**, choose **Side panel** and click **Open side panel now**, or click the Fablefill toolbar icon next time. The choice saves immediately across sites in this Chrome profile. **Popup** is the default. Switch back in the same place, then close the panel.

The panel uses [Chrome’s Side Panel API](https://developer.chrome.com/docs/extensions/reference/api/sidePanel) and needs Chrome 116 or later. It follows the active tab in its window. If you see **Connect this tab**, click the Fablefill toolbar icon on the new tab. Chrome gives the extension [temporary access](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab) when you click. Fablefill does not request access to every website.

Keep the panel open as you edit. The field list refreshes after input changes and when controls appear or disappear. Clicking a field label locates it without closing the panel. Use **Scan again** for pages that change silently.

## Search and change a field type

Open a field’s type dropdown and type a name, keyword or abbreviation. Try `dob`, `postal code`, `phone +1`, `employee_id` or `emial`. Results show their source so you can distinguish a form type, an extended profile field and your own custom type. Use ↑ or ↓ and Enter to select, or Escape to cancel.

Choosing a type saves a mapping for this site or its website group. It leaves the page unchanged until you fill. Use **Fill** or **Replace** on the same row to write only that field. Use **Reset to detected type** in the dropdown to forget its mapping.

## Add custom test data

Try the [Custom fields playground](http://127.0.0.1:5173/#custom).

1. In the **Tenant ID** dropdown choose **New type**. Enter `tenant-042` as a fixed value and choose **Save & select**.
2. In **Invitation code** choose **New type → Pattern** and enter `QA-######`. Check the preview and save.
3. In **Confirm invitation code**, search for and select the same **Invitation code** type. Click **Fill empty fields**. All four checks should pass.
4. Choose **New person** and **Refill form**. The tenant stays fixed. The invitation code is generated from the person and the saved type. Reusing that person repeats the code, even after changing only their email. Short patterns can produce duplicates.

Use `#` for a digit, `?` for an uppercase letter, `*` for either, and a backslash for a literal character, e.g. `\#`. Other characters stay as typed. A fixed value treats every character literally.

## Share custom fields across environments

Open **Preferences → Custom fields**. Create a new type or edit an existing one, check **Make global** and save. You can also check it when creating a type from the picker. Both fixed values and patterns are supported. Existing types stay local until you choose to share them.

Search for `global` in a field’s dropdown on localhost, staging or another site. Choose the shared type once per site or website group. To repeat a pattern across environments, use the same saved person and the same global type.

Editing a global type updates it everywhere. Unchecking **Make global** keeps it on the current site and removes its mappings elsewhere. Deleting it removes the type and its mappings everywhere. These changes leave values already on the page alone. **Clear rules** keeps all definitions. For a standalone site it clears that site’s mappings. In a group, confirming the prompt clears the shared mappings and this site’s private mappings.

Only use synthetic test data. Definitions are stored locally as plain text in this Chrome profile and any value filled into a page is visible to that site. Keep credentials and real IDs out of this library.

## Share mappings with a website group

1. Open the site with the mappings you want to reuse. Choose **Preferences → General → Website groups → New group**.
2. Give the group a name. Keep the current site and add each other environment with **Add**. Check the list and choose **Create group**.
3. On another site, open the same form and look at its field types in Fablefill. **Join with this site** adds an environment to a group that already exists.

Fablefill starts the group with your current site's mappings for built-in and global types. It compares the form and field identifiers, control type and section to match controls. Different markup can require a separate mapping. Each site belongs to at most one group. Protocol, hostname and port must match. Paths and URL parameters are discarded.

Local custom fields remain private to their site and can override a shared mapping. Other standalone rules are paused while the site belongs to the group. Removing a member restores its standalone rules. Deleting the group discards the shared rules. Grouping never enables attachments, test IDs, sandbox cards or automatic refill on the other sites.

## Customize the popup and panel

Open **Preferences → Appearance**. Choose **Light**, **Dark**, **Sage** or **Dusk**, then pair it with a style. **Regular** keeps the original layout, **Minimal** fits more fields in view and **Rounded** gives each row extra space. The preview shows a generated field and a locked one.

The default is **Light + Regular**. Changes apply immediately across sites in this Chrome profile. They leave the active person, form values and field locks alone.

## Lock individual fields

Click the open lock at the right of a field. The row turns blue and **Locked** shows all locks on the selected form. Click the closed lock to release it. A radio group counts as one field. You can lock an empty field, a manual choice or a generated value.

Locks take priority over **Replace manual values**, automatic refills, repairs, one-field fills, shortcuts and undo. You can still edit the field on the page. The lock stays in this tab when you close the popup or switch people. Reloading the page resets locks. Fablefill keeps field identifiers in the active document without saving the locked values as preferences. A site can still clear or remove its own controls. Lock the parent choice too if it determines which fields appear.

Try [Citizenship in Custom controls](http://127.0.0.1:5173/#widgets).

1. Choose the **Citizenship** step and select **Visa** on the page. Click **Fill empty fields** to generate the visa type and the other follow-up values.
2. Lock **Are you a citizen of the United States?** and **Visa Type**. Check **Locked** to see both.
3. Under **All fields**, open **Test options** and choose **Yes + confirm**. Check **Replace manual values** and click **Refill unlocked**. The Visa branch and H-1B stay in place. Try changing people with **Refill on person change** enabled too.
4. Unlock both fields and click **Refill all**. The citizenship answer changes to Yes and the visa fields disappear.

## Refill with the current person

**Refill form** uses the active person. It refreshes generated fields and fills eligible empty fields, including new fields that appear after your choices. By default, it keeps prefilled values, manual selections and edits, including fields you cleared and boxes you unchecked. Click **Replace** beside a field to replace one value.

To overwrite existing values, check **Replace manual values** and click **Refill all** (or **Refill unlocked** when locks are present). The number beside the checkbox counts eligible fields that would otherwise be preserved. This also applies to automatic refills while checked. The checkbox resets when you close Fablefill, change forms, switch tabs in the panel or load a different page. **Fill empty fields** stays separate. Protected fields, skipped mappings and disabled file or test-data options still apply.

To change people, choose **New person** or a favorite under **Saved people**. You can enable **Refill on person change** for this site. Chrome remembers this setting. **New & refill**, switching to a different saved person, and saving preferences that generate a new person will then refill the selected form. Enabled attachments may be uploaded immediately by the page.

Only the selected form on the current step is in scope. Fablefill tracks edits in the current document. Reloading the page or replacing controls can break that link, so existing values are preserved by default when their origin is uncertain. **Undo** reverts the last changed fields and leaves the active person selected.

## Try custom controls and repairs

Open [Custom controls](http://127.0.0.1:5173/#widgets). The seven local steps use React DayPicker and Radix UI. Use **Continue** yourself after each fill, or jump between steps in the application panel. **Reset** clears this simulation.

1. On Identity, open **Test options** and enable **Test SSNs**. Try **Zeros only** first. The masked field should reject it. Choose **999-12-3456** under **Test ID** and click **Fix fields**. Check that the date on the calendar matches the active person.
2. On Address, fill once. In **All fields**, set Phone Number to **Phone · 10 digits**, then apply it. The form expects +1. Switch the type back to **Phone** and apply it again. The phone is replaced in place. **Undo** restores its previous value.
3. On Citizenship, try **Visa** manually before filling. Four extra fields appear. The local simulator also supports **Yes + confirm** for the US branch and **No + confirm** for permanent residency.
4. Fill Financial profile and Investor profile to exercise range menus and repeated placeholders. Employment includes an unlinked job title caption. On Affiliations try each test answer on an empty form. **Check all steps** validates this local simulation.

On external development sites, enable **Test SSNs** for that origin only when appropriate. Select the test ID your validation expects. The 999 fixture uses a prefix [excluded from SSN assignment by the SSA](https://www.ssa.gov/employer/randomization.html). It only exercises format checks. It has no identity verification or sandbox approval semantics. The original zero-only playground examples and profile export keep their zero fixture. The extension never advances steps. Answer declarations and confirmations yourself on ordinary websites.

## Try the full person profile

Open [Full profile](https://fablefill.vercel.app/playground/#profile). The base form has the same 112 fields as a Fake Person Generator person export, plus confirmation of the email, password, full test SSN and final four digits. The optional **Include related profiles** adds 87 fields for address and phone formats, HR, student records, customer orders, social profiles and devices. Start with that option enabled for the 203-field run.

1. On the hosted form in Fablefill 1.1, open **Test options** in the popup or side panel. Enable **Profile samples** and **Test SSNs**, then choose **Fill empty fields**. The options are independent. You can turn them on after a partial fill and fill again. Leave the page’s **Add test values** off to test the extension alone. On [localhost](http://127.0.0.1:5173/#profile), Profile samples starts on.
2. Expect **116 / 116** or **203 / 203**. Try editing a password, a salary bound, an order amount or the ZIP. **Find next issue** cycles through the remaining problems. When the form can calculate a correction from related fields, click **Use matching value** below the error.
3. **Export 112-field JSON** downloads the base record as entered in the form. The popup's **Copy 112-field JSON** under the person's name copies the generated version. Both include a synthetic password and SHA-256 digest. Use only test data. The four extra checks and 87 optional fields stay out of this export.
4. Try **New person**, **Refill form**, and **Undo**. Use **Reset** to clear the form. The active person lives in the extension and survives a page reset.

With version 1.0, use the hosted page’s **Add test values** after filling. The page supplies the remaining examples, including a zero-only SSN. Turning that page option off removes its unchanged samples. Turning the extension option off only affects future fills. Use **Undo** to reverse a fill.

### Use profile samples in your own test app

Add `data-fablefill="simulation"` to a development form and use matching native controls. Only mark test environments you control. Enable **Profile samples** on each test origin. The setting starts off on hosted sites and is never shared through website groups.

```html
<form data-fablefill="simulation">
  <label>Passport <input name="passport" autocomplete="off"></label>
  <fieldset>
    <legend>Online now</legend>
    <label><input type="radio" name="online_now" value="Yes">Yes</label>
    <label><input type="radio" name="online_now" value="No">No</label>
  </fieldset>
</form>
```

The field name and label must identify the same profile attribute. Leave autocomplete unset or use `off`. Subscription, notice, online and verification flags use plain Yes/No radio buttons or selects. The 2FA example is a fictional status. The password digest comes from the generated test password. Real login codes, agreements and signature authorizations stay manual.

See the [field comparison and test notes](../research/profile-coverage.md) for the scope of the export, related generator pages and placeholder values.

## Try the full brokerage application

Open the [hosted brokerage playground](https://fablefill.vercel.app/playground/#brokerage) or [run it locally](http://127.0.0.1:5173/#brokerage). This cash account simulation runs entirely in your tab. Resetting, leaving the form or refreshing the tab discards the application.

1. In Fablefill 1.1.1, open **Test options** and enable **Profile samples**, **Test SSNs** and **Attach sample files**. Profile samples uses the same per-site switch as Full profile. It starts off on hosted sites and on for localhost. With earlier hosted builds, select the disclosures and confirmations manually.
2. Leave **Test answers** at **No + confirm** and click **Fill empty fields**. Fablefill adds a separate trusted contact, fills their details, confirms the contact is 18 or older, answers the three disclosures and checks the fictional-data confirmation. Expect **51 / 51** on a blank form. No review or submission happens automatically.
3. For the longest path, reset the form, select **Send mail to a different address**, choose **Yes + confirm** and fill. Expect **61 / 61** including the firm, ticker, public role and letter. Choose **Manual** to control all six choices yourself. If you open the contact section manually, Fablefill can still fill the contact details. To omit the contact while using automatic answers, lock **Add a trusted contact** while it is unchecked.
4. Choose **Review application** to inspect the masked summary. Try **Reject proof of address**, then attach a new sample PDF with Fablefill. The previous file will be rejected even with a new filename. Review again and **Finish simulation**. Only the local completion message changes.
5. Try **Introduce four errors** after filling. Open the extension, choose **To do** and click the search icon. Search for “deposit” and select its label. Try correcting the deposit to 600, then **Restore test values**. Your fix should remain. The filter includes required checkboxes. Undo keeps the trusted contact section open if you have edited or locked a contact field.

Try switching employment to student or retired, selecting **Turns 18** in Preferences, changing salary across a range boundary, editing a generated name before a profile update, or trying a corrupt file. The [research notes](../research/brokerage-scenarios.md) explain the source examples and the playground's test-specific rules.

## Controls

- **⌥⇧F** fills empty fields and retries invalid generated values. **⌥⇧U** undoes the last fill. On Windows and Linux use Alt instead of Option. Resolve shortcut conflicts at `chrome://extensions/shortcuts`. With multiple forms, focus a field before using the shortcut or choose a form in the popup.
- **Refill form** applies the active person to generated and newly available fields. **Refill on person change** is optional and starts off for each site. Undo works on the current document, up to eight batches.
- Click the person's name to inspect values, copy one, copy profile JSON or generate a fresh email. Star a person to reuse them in another tab. Remove favorites from **Saved people**.
- Open **Preferences → General** to choose a US location, gender, age range or age boundary, email domain, phone format and avatar size. Saving these profile settings generates a new person.
- Under **All fields**, changing a type saves that mapping for this website or its group. For a populated field, **Replace** replaces just that field. You can also focus a text field and right-click for the Fablefill menu.
- **Scan again** refreshes validation status. **Fix fields** retries rejected generated values that still match the last fill. **Fill & fix** also fills empty fields. Phone detection reads nearby hints and validation feedback and tries alternative formats of the same number. Late errors may require a rescan.
- In long forms, search by field label, group or type. **To do** shows unlocked empty inputs and filled inputs currently flagged by browser constraints or `aria-invalid`. Click any label to focus its control. Search filters the list only. **Fill empty fields** still covers the selected form.
- For apps you control, use HTML autocomplete tokens or add hints such as `data-fake="person.birthday"`, `data-fake="employment.annualSalary"` or `data-fake="uuid"`. The supported keys are in [core/model.ts](core/model.ts).

## Playground walkthrough

| Example | Try it | Expected result |
| --- | --- | --- |
| [Account signup](http://127.0.0.1:5173/#signup) | Fill, edit the first name, then undo | Your edit stays and the other generated values clear |
| [Brokerage](http://127.0.0.1:5173/#brokerage) | Try the walkthrough above | Distinct contacts and street lines, delayed cities, consistent financial values and configurable test answers |
| [Custom controls](http://127.0.0.1:5173/#widgets) | Try the seven steps above | Calendar, pop-up menus, button choices, weak captions and phone repair |
| [Full profile](http://127.0.0.1:5173/#profile) | Enable related profiles and fill | 203 checks pass, with the original 112 fields available as JSON |
| [Personal details](http://127.0.0.1:5173/#personal) | Choose **Turns 21** and fill | Exact birthday boundary, two formats of the same phone, radio and bio pass |
| [Address](http://127.0.0.1:5173/#address) | Fill, then change the ZIP to 00000 | Location check fails |
| [Employment](http://127.0.0.1:5173/#employment) | Change the generated salary by $1,000 | Monthly income check fails until it matches |
| [Sandbox payment](http://127.0.0.1:5173/#payments) | Fill once, then enable **Stripe sandbox cards** and fill again | Only the card fields depend on this switch. **Test SSNs** is independent. Switch off afterward |
| [File uploads](http://127.0.0.1:5173/#uploads) | Check **Attach sample files** in the popup and fill | Initials avatar and test PDF pass. Undo clears them |
| [Multi-step form](http://127.0.0.1:5173/#onboarding) | Fill each step in one tab. Click Continue manually | Step three checks the same name and email from step one |
| [Edge cases](http://127.0.0.1:5173/#constraints) | Map Reference token to UUID. Click **Fill**, fill other fields, enter 123456 and tick the consent box manually | Original email survives. Reset and fill again to check the saved mapping |
| [Custom fields](http://127.0.0.1:5173/#custom) | Save a fixed tenant ID and a pattern for both invitation fields | The two codes match and the fixed ID survives a person change |

## Scope and privacy

- Active tab access applies only after invocation. Fablefill targets visible controls on HTTP(S) pages in the main frame. It handles native inputs, React inputs, common masks, native patterns, date limits, stepped numbers, button comboboxes with listboxes, grouped radio buttons and date-of-birth dialogs with month and year dropdowns and exact day markers. Other custom controls, closed shadow roots, embedded payment frames and server-only checks may need manual work. Some widgets have no clear action. Undo reports values it could not restore.
- Explicit age choices can conflict with date restrictions. Pick a compatible person or intentionally test the rejection. US addresses use eight city/state/ZIP combinations and fictional street lines. Phone numbers are fictional and email defaults to example.com.
- Attachments require a site opt-in. Undo cannot reverse network requests. The test card and all-zero SSN fixtures follow [Stripe test cards](https://docs.stripe.com/testing) and [Connect sandbox cases](https://docs.stripe.com/connect/testing?accounts-namespace=v1). Never use these fields to identify a real person or make a live payment.
- The brokerage simulation has no broker connection, identity verification, compliance checks or file server. The PDF validator checks type, extension, size, header and end marker. Image checks include decoding and dimensions. Duplicate checks compare exact bytes. Do not use these tests to establish document authenticity.
- Fablefill uses local rules. It fills ordinary radio groups and required non-consent checkboxes. On a hosted form marked with `data-fablefill="simulation"`, Profile samples recognizes only the [brokerage example’s](../playground/src/brokerage/application.ts) matching field names, labels and native controls. Use required Yes/No radio pairs with matching labels and values inside a fieldset with a question legend. Only the two specific test confirmations and **Add a trusted contact** qualify as brokerage checkboxes. Other optional checkboxes and recognized agreements on ordinary sites stay manual. Review all fields on unfamiliar pages. Slower dependent controls may need a rescan. Page scripts can reset dependent fields and defeat undo.
- The active person is scoped to the tab and origin in session storage. File attachment, Stripe sandbox cards, test SSNs and test answers persist separately per origin in local extension storage, including across tabs and refreshes. The protocol, hostname and port must match. File and card options start off. Zero-only SSNs start on for loopback and off elsewhere. Options are saved immediately and also apply to keyboard fills. Saved people (including generated passwords), mappings and preferences use local extension storage. No account, AI model, analytics or external data service is required. The playground stores the multi-step name and email in the tab's session storage to compare steps. Do not enter real information.

## Development

Use Node 24 and npm. Run these commands from the project root.

```sh
npm ci
npm run check
npm run build
npm run preview
```

Run `npm test` in another terminal while preview is running. If needed, install the test browser with `npx playwright install chromium`. Tests load the production build in a temporary Chrome for Testing profile, open the toolbar popup and exercise the local forms. Screenshots are written to `test-results/`. For live playground edits, use `npm run dev` in place of preview.

Run `npm run test:locks` for the lock and popup layout scenarios.

Run `npm run test:panel` to test website groups, global fields across origins, the native Chrome side panel, toolbar behavior, live updates, tab changes and panel widths.

Run `npm run test:appearance` to check all 12 combinations, keyboard selection and persistence across sites.

Run `npm run test:brokerage` for the long application, eight-profile matrix and hosted Profile samples scenarios. Use `npm run measure` to measure the first fill with both optional sections enabled. It writes a versioned JSON summary and screenshots under `test-results/`. To compare a prior build against the same playground, set `FABLEFILL_BUILD` to its unpacked extension folder.

Run `npm run test:profile` to exercise both localhost and a simulated public origin using the local build. To compare the generated export's field names and JSON types against a reference, set the optional `PROFILE_SCHEMA` environment variable to the reference file's absolute path before running that test. The test reads the file locally. It never imports the reference person's data into the extension.
