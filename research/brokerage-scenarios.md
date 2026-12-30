# Individual US brokerage onboarding

Use these examples to test Fablefill on a local form with fictional people. Keep all data in the playground. Never submit applications, contact a broker, or use real tax identifiers or identity documents.

## What applicants may see

The SEC lists common questions about name, birth date, residence, phone, email, tax and government identification, occupation and employment at a brokerage. Financial questions may cover income, net worth, current investments, investing experience, goals, risk tolerance, time horizon and the need for quick access to cash. Firms use different labels for goals and risk. [SEC account opening bulletin](https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins-43)

For noninstitutional accounts, FINRA requires reasonable efforts to obtain a trusted contact’s name and contact details. The contact must be at least 18. The firm must explain in writing when it may contact that person and share information. Customers can decline and still open an account. [FINRA Rule 4512(a)(1)(F) and Supplementary Material .06](https://www.finra.org/rules-guidance/rulebooks/finra-rules/4512)

## Alpaca Broker API specifics

For a new individual US equities trading account with inline identity, Alpaca requires contact details, identity and disclosures. An optional trusted contact needs at least one of email, phone or street address. Objective, risk tolerance, horizon and liquidity needs belong at the account level. [Create an Account](https://docs.alpaca.markets/us/reference/createaccount)

Alpaca’s sample separates citizenship, birthplace, tax residence and funding source. It gives separate lower and upper bounds for annual income, total net worth and liquid net worth. [Broker API example](https://docs.alpaca.markets/us/docs/getting-started-with-broker-api)

Follow-up requests can include company details for a control person, firm details for an affiliation, occupation and address for political exposure, or an exposed relative’s name. Verification may call for identification or proof of address depending on the result and specific request. [Alpaca verification events](https://docs.alpaca.markets/us/docs/account-status-events-for-kycaas)

## How the simulation differs from a broker

The playground models one US individual cash account. The eight locations, income bands, age bounds, $100 deposit steps, zero-only tax ID and required attachments are local test rules. A trusted contact is optional. Adding one requires both an email address and a phone number so that the two repeated fields can be tested. The form deliberately exercises a delayed city selector, two image formats and a simulated request for a replacement PDF.

No data is sent to any broker. There is no identity verification, underwriting or suitability decision. A complete application means only that the local checks passed.

## Behavior measured in 0.3.0

On the explicitly marked local simulator, **No + confirm** answers blank disclosure questions and checks required confirmations. **Yes + confirm** also opens and fills the follow-ups. **Manual** retains the 0.2.0 review workflow. In this version a first fill may intentionally answer all five manual controls in the table below. The zero SSN option is independent of the card option.

## Historical comparison of 0.1.0 and 0.2.0

I compared both production builds in temporary Chrome for Testing profiles on the same local application. Both runs enabled a different mailing address, a trusted contact, sandbox fixtures and sample files. The test measured one press of **Fill empty fields** before any manual answers.

| Initial fill | 0.1.0 | 0.2.0 |
| --- | --- | --- |
| Valid required fields eligible for automation | 43 | 47 |
| Blank eligible fields | 2 | 0 |
| Eligible fields flagged by the page | 5 | 0 |
| Disclosures or confirmations answered by the extension | 2 | 0 |

The old build answered two disclosures, which opened extra fields. That changed the denominator. It also copied the applicant into the trusted contact, repeated the home street, failed to match an income band and supplied duplicate PDFs. In the new build the five manual answers stay blank. After the tester completes them and chooses Yes to all disclosures, a second fill supplies the follow-ups. The full scenario reaches 61/61 including populated optional controls.

The scanner uses the field name, visible label, input type, surrounding group and HTML autofill tokens. The latter distinguish repeated sections and separate phone components. [HTML autofill field names](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#autofill)

## Reproduce the checks

Build the project and run its local preview as described in the [walkthrough](../README.md). Run `npm run measure` for a new first-fill report. To repeat the baseline, unzip the archived 0.1.0 extension into a separate directory and set `FABLEFILL_BUILD` to that directory before running the measurement. Generated profiles vary across runs.

- `tests/alpha.mjs` covers the other eight forms and plain HTML, including a split telephone number, several forms on one page, longer disclosure options and a prefilled annual salary.
- `tests/brokerage.mjs` exercises all five employment states, both optional sections, disclosures, age and income boundaries, six viewport widths, manual edits, undo, file failures and reattachment after rejection. It also watches for page requests after the form loads.
- `tests/matrix.mjs` varies all eight locations, age preferences, phone formats and three image sizes across eight runs. It also starts a form with a birthday, two states, salary and net worth that conflict with the selected profile.

These tests use a local React page and controlled HTML fixtures. They cannot establish a success rate on arbitrary websites. Closed shadow roots, embedded broker widgets, remote validation and longer asynchronous delays remain outside the tested scenarios.
