<p align="center">
  <img src="public/mark.svg" width="64" height="64" alt="">
</p>
<h1 align="center">Fablefill</h1>
<p align="center">Fill test forms in Chrome with one consistent synthetic person.</p>
<p align="center">
  <strong><a href="https://chromewebstore.google.com/detail/fablefill/nlonocgfcfkadnmbcbalabbbpjhmjjna">Add to Chrome</a></strong> ·
  <a href="https://fablefill.vercel.app/">Try the demo</a> ·
  <a href="https://fablefill.vercel.app/playground/">Open the playground</a> ·
  <a href="https://github.com/sponsors/b4rb13">Sponsor</a>
</p>

![Fablefill in Chrome’s side panel beside a signup form with all six validation checks passing](docs/store/01-signup.png)

Fablefill is a free Chrome extension for developers and testers. Use the same name, address and date of birth through a multi-step flow. Lock a choice like visa type, switch people, and run the same branch again. Everything runs locally. No account or API key is needed.

## Try it in a minute

1. Open [Fablefill in the Chrome Web Store](https://chromewebstore.google.com/detail/fablefill/nlonocgfcfkadnmbcbalabbbpjhmjjna) in Chrome 116 or later and choose **Add to Chrome**.
2. Pin Fablefill in Chrome’s Extensions menu. Open [Account signup](https://fablefill.vercel.app/playground/#signup) and choose **Fill empty fields**. All six checks should turn green.
3. Edit a name and lock the email. Choose **New person** and **Refill form**. The edited name and locked email stay in place. Choose **Undo** to return to the previous fill.

**Manual installation** — [Download the 1.1.1 ZIP](https://fablefill.vercel.app/fablefill-1.1.1.zip) and extract it into a folder you plan to keep. Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select the folder containing `manifest.json`.

Prefer to see the page as you fill it? Choose **Preferences → General → Side panel**. For keyboard shortcuts use **Alt+Shift+F** to fill and **Alt+Shift+U** to undo. On macOS use Option in place of Alt.

**New in [1.1.1](https://github.com/b4rb13/fablefill/releases/tag/v1.1.1)** — Try the [brokerage simulation](https://fablefill.vercel.app/playground/#brokerage). Turn on **Test options → Profile samples** to add a trusted contact, answer three disclosures and check both test confirmations. Undo keeps the contact section open if you edited or locked a field.

## Set up your app once

In **Preferences → General → Website groups**, create a group on the site whose mappings you want to reuse. Add the exact origins for your other environments, for example `http://localhost:3000`, `https://dev.example.com` and `https://staging.example.com`.

- **Share a mapping.** Choose a type for an unfamiliar field. The same form and control on another group member will pick up the rule. A site's previous standalone rules return when it leaves the group.
- **Define your own data.** Choose **New type** in the searchable picker. Save a fixed tenant ID or a repeatable pattern like `QA-######`. Map both invitation fields to the same pattern to get matching codes.
- **Choose where it applies.** **Make global** makes a custom type available throughout this Chrome profile. Groups share mappings for built-in and global types. Local custom data and switches for files, test IDs and sandbox cards stay with their site.

[Website groups and custom fields](docs/playground.md#share-mappings-with-a-website-group) · [Pattern example](docs/store/03-pattern.png) · [Group example](docs/store/04-groups.png)

## Explore the playground

| Scenario | What to try |
| --- | --- |
| [Custom controls](https://fablefill.vercel.app/playground/#widgets) | Open a calendar, repair a phone format and test a conditional visa branch. |
| [Brokerage application](https://fablefill.vercel.app/playground/#brokerage) | Enable **Profile samples**, **Attach sample files** and **Test SSNs** for 51 checks. Choose **Yes + confirm** and add a mailing address for [all 61 checks](docs/playground.md#try-the-full-brokerage-application). |
| [Full profile](https://fablefill.vercel.app/playground/#profile) | Enable related profiles for 203 checks. In 1.1, turn on **Profile samples** and **Test SSNs** before filling. In 1.0, use the page’s **Add test values** after filling. |
| [Custom fields](https://fablefill.vercel.app/playground/#custom) | Reuse a tenant ID and match two invitation codes. |

The [walkthrough for all 12 forms](docs/playground.md) covers setup, validation, recovery and limitations. **Profile samples** recognizes specific fields on [marked test forms](docs/playground.md#use-profile-samples-in-your-own-test-app). It starts off on hosted sites and on for localhost. Each site remembers its own setting, even in a website group. Agreements on ordinary sites stay manual.

## Privacy and limits

Fablefill reads forms in the active tab after you invoke it. It uses local rules and bundled data. Saved profiles, custom values and site mappings persist in Chrome. Use only synthetic data on sites you have permission to test.

**Fablefill never submits forms.** Pages can autosave or upload files as soon as a value changes. Undo cannot retract a request. Review fills before continuing. Embedded frames, closed shadow roots, unusual controls and server-side checks can require manual work. [Read the privacy policy](https://fablefill.vercel.app/privacy).

## Build and test

Use Node.js 24 and npm. To reproduce the current download, check out [v1.1.1](https://github.com/b4rb13/fablefill/tree/v1.1.1).

```sh
npm ci
npm run check
npm run build
npm run preview
```

Load `dist/chrome-mv3` in Chrome and open [the local playground](http://127.0.0.1:5173/). The build also creates a versioned ZIP in `dist/`. In a second terminal, run the browser suite with a disposable profile.

```sh
npx playwright install chromium
npm test
```

For the landing page, run `npm run build:site` followed by `npm run preview:site`. Run `npm run test:site` in another terminal. See [Chrome Web Store materials](docs/chrome-web-store.md) for release checks and screenshots.

## Contributing and support

[Report a bug](https://github.com/b4rb13/fablefill/issues) with the Chrome version, a minimal synthetic form and the result you expected. Leave private URLs, credentials and real form data out of public issues. For changes to field matching, include a regression example.

Built by [b4rb13](https://b4rb13.space). [GitHub Sponsors](https://github.com/sponsors/b4rb13) supports development. All features are free.

Copyright © 2026 b4rb13 and Fablefill contributors. Licensed under [GPL-3.0-only](LICENSE), without warranty. Bundled libraries, icons and fonts retain their own licenses. The extension includes third-party notices.
