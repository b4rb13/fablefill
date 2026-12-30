# Can a Chrome extension fill developer test forms?

**Yes, for standard HTML controls on ordinary web pages.** Start with a Manifest V3 action that fills empty fields in the selected form with repeatable synthetic data. Preserve existing values, skip ambiguous fields and consent, report what changed, and leave submission to the developer.

## The product I would test

Pick **US applicant · turns 21 today**. Fill one step at a time, keeping the same person across steps in the same tab and origin. Change the birthday by one day to exercise the rejection path. Keep the other values fixed so the developer can isolate the failure. Offer **Undo**, **New person** and **Regenerate email only**.

When a developer corrects a field, offer to remember its meaning or format for that form. For instance, remember that “Mobile” takes national digits because a separate picker supplies the prefix. On the next run, apply that rule to a fresh number. Let teams share these mappings as reviewed JSON without copying page values. A project could also supply approved test fixtures for rules that only its backend knows.

There is strong overlap with existing products. [Fake Filler](https://fakefiller.com/) offers a free tier with 25 custom fields. [FormValid](https://chromewebstore.google.com/detail/formvalid-%E2%80%93-form-filler-f/cagmjbajoigbkomojafkgbaokencjmlk) advertises validation retries and image or PDF attachments. [QAFiller](https://chromewebstore.google.com/detail/qafiller-%E2%80%94-smart-qa-form/nmnbeolcnlgbfecmbejicmdpekpjjkoh) advertises repeatable runs and invalid inputs. These are vendor descriptions. No comparative tests were run.

Before expanding the catalog, compare those tools and a prototype on the same signup, multi-step onboarding and upload forms in a test environment. Measure time to advance, manual corrections per completed step and whether the same correction recurs on a second run with fresh data. Count unexpected overwrites and uploads separately. Test with and without saved rules.

## Where the data comes from

[Fake Person Generator](https://www.fakepersongenerator.com/) assembles records from dictionaries, reference tables and generated fields. Its [terms, sections 2–5 and 8](https://www.fakepersongenerator.com/Site/terms) allow exported records in software and QA without a license fee, prohibit scraping, and reserve the source datasets. I found no documented public API or downloadable source database. Support user-pasted JSON for fictional test records, preview recognized fields and ignore remote image URLs, passwords and identity numbers. Generate avatars locally.

For ordinary use, bundle a single locale of [Faker](https://fakerjs.dev/api/) for names, jobs, companies and text. Generate one profile, derive related fields from it and choose city, state and ZIP as a matched set from a small curated table. Use a fictional street and make no delivery claim. For reproducible tests, pin the generator version and reference date alongside the seed, or export the exact synthetic values. [Faker reproducibility notes](https://fakerjs.dev/guide/usage)

Use [example.com](https://www.iana.org/domains/reserved) for email and [fictional NANPA numbers](https://www.nanpa.com/numbering/555-line-numbers) for US phones. Format the same number for the widget with [libphonenumber](https://github.com/google/libphonenumber). For SSNs and payment fields, require a selected test environment and its documented fixtures. Otherwise skip them. [Stripe Connect test cases](https://docs.stripe.com/connect/testing?accounts-namespace=v1) and [Stripe test payments](https://docs.stripe.com/testing) illustrate why the expected outcome matters.

## What worked in Chrome

A temporary local page ran eight checks using page JavaScript and native HTML controls. All eight passed. No extension was installed and no form was submitted. This does not establish framework, extension isolation, custom uploader or server compatibility.

| Check | What happened |
| --- | --- |
| Birthday with a maximum date | The day after the cutoff failed. The cutoff itself passed. |
| US telephone with a ten-digit pattern | The international form failed. The same number in national digits passed. |
| Last four digits | A field that excludes four zeros rejected the Stripe Connect sandbox success case. Report the conflict to the developer and preserve the scenario. |
| Minimum length | Chrome reported a scripted three-character value as valid despite a five-character minimum. |
| File selection and event | A generated PNG decoded from the form's own `FormData` at 512 × 512. The form saw a synthetic change event. |

## Where the extension can run

A toolbar click or extension shortcut grants temporary access to the active tab’s main origin. Access survives same-origin navigation and ends on an origin change or tab closure. Restricted pages such as `chrome://` remain inaccessible. [Chrome’s activeTab permission](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab)

Pair `activeTab` with `scripting`. By default, `chrome.scripting.executeScript()` targets the main frame. Selecting `allFrames` changes the targets but grants no additional host access. Start with the main frame and explicitly exclude third-party embeds from coverage. [Chrome’s scripting API](https://developer.chrome.com/docs/extensions/reference/api/scripting)

## How to choose and verify values

Use HTML’s `autocomplete` tokens first. For instance, `shipping postal-code` distinguishes a delivery postcode from a billing one. Fall back to input type, associated label, and field name. Keep related fields consistent within each group. [HTML autofill](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#autofill)

Generate within the declared range, step, pattern, and length limits. Read back each value and inspect its native validity. Check lengths separately because HTML’s too-short and too-long checks depend on a user edit. [HTML constraints](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#constraints) and [length rules](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#attr-fe-maxlength)

Send the appropriate bubbling `input` and `change` events. Script-dispatched events have `isTrusted === false`. Test controlled inputs after a re-render and verify the application’s form data before claiming framework support. [DOM event trust](https://dom.spec.whatwg.org/#dom-event-istrusted)

## Generated attachments

For an opt-in attachment, generate valid bytes for a small fixture, construct a [File](https://www.w3.org/TR/FileAPI/#file-section), add it to a new [DataTransfer](https://html.spec.whatwg.org/multipage/dnd.html#the-datatransfer-interface) with `items.add(file)`, then assign `input.files = transfer.files`. HTML permits replacing the selected file list. Assigning a nonempty disk path to `input.value` throws. [HTML input properties](https://html.spec.whatwg.org/multipage/input.html#dom-input-files)

Treat [`accept`](https://html.spec.whatwg.org/multipage/input.html#attr-input-accept) as a type hint. Report “attached” only after verifying the selection. Custom drop zones and server checks need separate tests. Warn that a site could start uploading on change.

## Optional AI and preferences

Chrome supports the on-device Prompt API for extensions from version 138 on eligible desktops. Hardware, free space, and an initial model download limit availability. [Chrome Prompt API](https://developer.chrome.com/docs/ai/prompt-api)

In the extension UI, detect `LanguageModel` and check `availability()` with the requested languages. Offer a separate user action for downloads. Use local rules immediately while downloading, when unavailable, or on error. Reserve AI for classifying ambiguous labels. [Chrome availability and activation](https://developer.chrome.com/docs/ai/get-started)

Use `storage` and `chrome.storage.local` for preferences like locale. Content scripts have access by default, so restrict access to trusted contexts with `setAccessLevel()`. Keep form contents and attachments out of persistent storage. [Chrome storage API](https://developer.chrome.com/docs/extensions/reference/api/storage)
