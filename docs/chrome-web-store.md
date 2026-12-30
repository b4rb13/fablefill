# Chrome Web Store update · Fablefill 1.1.1

## Release plan

1. Wait for Google to approve 1.0.0. Submit 1.1.1 directly on the same item, skipping 1.1.0. Chrome permissions are unchanged.
2. Before distribution, publish the matching source tag, update the website and README download references together, and verify the public ZIP against the tested build. Keep the Chrome Web Store install URL on the same listing.
3. Open the existing Fablefill item in the [developer dashboard](https://chrome.google.com/webstore/devconsole) and choose **Package → Upload New Package**. Upload only the versioned extension ZIP. Check the description, privacy answers, distribution and reviewer instructions. Choose **Submit for Review** with automatic publication turned off. Confirm the review status in the dashboard. [Google’s update guide](https://developer.chrome.com/docs/webstore/update/)

### What's new

Enable **Profile samples** to fill mock documents, health history, security examples and status fields in marked development forms. In the brokerage simulation, the same switch adds a trusted contact, answers the three disclosures and checks both test confirmations. Fablefill remembers the choice separately for each site. Forms that require an all-zero test SSN now say so in Test options.

Draft listing and release checklist. [Publisher dashboard](https://chrome.google.com/webstore/devconsole) · [Submission guide](https://developer.chrome.com/docs/webstore/publish) · [Image specifications](https://developer.chrome.com/docs/webstore/images) · [User data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq)

## Listing

| Field | Suggested entry |
| --- | --- |
| Name | Fablefill |
| Category | Developer Tools |
| Language | English |
| Price | Free |
| Homepage | [Fablefill](https://fablefill.vercel.app/) |
| Support | [Issues](https://github.com/b4rb13/fablefill/issues) |
| Privacy | [Privacy policy](https://fablefill.vercel.app/privacy) |
| Minimum Chrome version | 116 |

### Short description

Fill test forms with synthetic US profiles, sample files and reusable mappings. Keep manual edits and undo changes.

### Detailed description

Test a signup, onboarding flow or checkout with one consistent fictional person. Open Fablefill on a development page and fill empty fields. The same profile stays with you as you move between steps on that site in the same tab.

- Check matching email addresses and passwords, dates, phone formats and address fields.
- Keep the extension alongside the page in Chrome’s side panel or open it as a popup.
- Lock fields that control a conditional flow. Switch people and refill while preserving your manual edits.
- Find a field by name, choose another type, replace one value or undo a fill.
- Create fixed values and repeatable patterns for fields like tenant IDs and invitation codes.
- Group your local, development and staging sites to share field mappings.
- Opt in to sample images, PDFs and sandbox fixtures on each test site. Enable Profile samples on marked development forms for extra synthetic profile fields and brokerage test answers.

Fablefill runs locally with bundled data. No account or API key is required. After you invoke it, it reads forms on the active page to match fields and preserve edits. It saves your preferences, custom types, mappings and favorite test people in Chrome. It never submits forms. A page may autosave or upload files when values change.

Use synthetic data on authorized test environments only. Review the results, especially on custom controls and multi-step forms. The extension leaves protected agreements and certain sensitive fields for manual review.

## Single purpose

Fill web forms on demand with consistent synthetic test data for software development and quality assurance.

## Permission explanations

| Permission | Use |
| --- | --- |
| `activeTab` | Temporarily access the tab selected by the user to identify its site and work with its forms. |
| `scripting` | Run packaged form detection, filling, validation, field location and undo code in the selected tab. |
| `storage` | Keep preferences, saved test people, custom fields, website groups, mappings and per-site switches locally. Associate a temporary profile with each tab and site for multi-step forms. |
| `contextMenus` | Let the user choose a test value for an editable field from Chrome’s right-click menu. |
| `sidePanel` | Keep the profile, form controls and validation feedback visible beside the active page when selected in Preferences. |

No persistent host permissions. All executable code ships in the ZIP. No remotely hosted code, analytics, advertising, third-party form service or external AI inference. The optional Sponsor link opens GitHub on a user click.

## Privacy review

Review the final dashboard wording against the [privacy policy](https://fablefill.vercel.app/privacy) before certification. Include local processing in the disclosure.

- Fablefill reads the active site and visible form content, choices, validation hints and current values. These may include identifiers, contact, financial or authentication fields. It observes form changes for manual edits and side panel updates. It does not inspect browser history or track unrelated navigation.
- Undo can hold prior values and file selections in page memory. Settings, origins, field identifiers, custom values, patterns and favorited synthetic profiles remain in local extension storage. Generated passwords are test fixtures. Never store secrets or real personal records.
- The extension sends no form entries to its developer. Values and enabled files are placed on the site the user selects. The site may transmit those values independently. Copy actions write to the clipboard.

## Reviewer steps

No sign-in or paid account is required. Open [Account signup](https://fablefill.vercel.app/playground/#signup). Invoke Fablefill and choose **Fill empty fields**. Check the six passing validations. Lock the email, edit the first name manually, choose **New person**, then **Refill form**. Both changes should be preserved. Try **Undo**. Open **Preferences → General** to switch to the side panel or inspect website groups.

For 1.1.1, open [Full profile](https://fablefill.vercel.app/playground/#profile) and leave the page’s **Add test values** off. In the extension, enable **Test SSNs** and fill. Expect 102 of 116 checks to pass. Turn on **Profile samples** and fill the 14 remaining fields. Expect 116 of 116. Enable **Include related profiles** on the page and fill again for 203 of 203. Test accounts, ID references and profile flags are synthetic. No external verification or form submission occurs.

Open the [brokerage simulation](https://fablefill.vercel.app/playground/#brokerage). Keep **Profile samples** and **Test SSNs** enabled, turn on **Attach sample files** and use **No + confirm**. Choose **Fill empty fields**. Expect 51 of 51 checks, including a separate trusted contact, the age confirmation, three disclosures and the fictional-data confirmation. **Undo** clears the fill. No real account is created.

## Package and artwork

1. From the release tag, use Node 24 and run `npm ci`, `npm run check`, then `npm run build`. Run the tests as described in the [README](../README.md#build-and-test).
2. Verify the [1.1.1 release ZIP](https://github.com/b4rb13/fablefill/releases/download/v1.1.1/fablefill-1.1.1.zip) against SHA-256 `6727b88900d669b306857d08e88202d5dc774c41e0a95f0bcaba733750eb5a31`. Upload that ZIP with the manifest at the root. The package build checks version, referenced files, license notices and archive integrity. Keep the matching source tag `v1.1.1` available.
3. Use the [128 px icon](store/icon.png), [440 × 280 promotion](store/promo.png) and these 1280 × 800 screenshots in order.

| Screenshot | Suggested caption |
| --- | --- |
| [01 · Signup](store/01-signup.png) | Fill a signup and review validation beside the form. |
| [02 · Field types](store/02-types.png) | Lock a field and search for the right type. |
| [03 · Custom pattern](store/03-pattern.png) | Generate a reusable invitation code from a pattern. |
| [04 · Website groups](store/04-groups.png) | Share field mappings between development and staging. |

To recapture, run the built playground with `npm run preview` and the landing page with `npx vite site --host 127.0.0.1 --port 4174 --strictPort` in separate terminals. Install Chromium with `npx playwright install chromium`, then run `npm run assets`. The script combines screenshots of Chrome’s separate page and side panel targets. Review all images before submitting.

Confirm the developer account, contact details, distribution choices, privacy answers and review settings in the dashboard. Store submission and approval are separate from building this package.
