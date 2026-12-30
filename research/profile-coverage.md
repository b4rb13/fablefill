# Profile field coverage in Fablefill 0.3.0

## Person export

I compared the supplied JSON with the Copy JSON record displayed on [Fake Person Generator](https://www.fakepersongenerator.com/). Both had the same 112 keys in the same order. The supplied file contained 99 strings, 10 numbers and three arrays. The arrays hold skills, software and benefits. The supplied password digest matched the password. The live record was for a different generated person, so this is a schema check and a consistency check, not an independent verification of the original person's values.

The site shows a formatted address assembled from individual components. It displays the state code and full name together. The export retains the components and adds details such as salary bands, software and benefits. On the inspected page the displayed provider aliases and separate mailbox links did not always represent the same address. Fablefill uses reserved example domains for these different roles and makes no requests to mail services.

## Local coverage

[Full profile](http://127.0.0.1:5173/#profile) renders all 112 keys plus four confirmation checks. It compares names and initials, age and birthday, city and ZIP, monthly and annual salary bounds, registration and login, password digest and confirmation values. The generated record, user-entered form, and downloaded JSON are checked independently in the browser test. Extra fields are available through **Include related profiles**.

| Related pages inspected | Extra scenario | Fields |
| --- | --- | ---: |
| [Address](https://www.fakepersongenerator.com/random-address), [time zone](https://www.fakepersongenerator.com/random-time-zone-generator), [phone](https://www.fakepersongenerator.com/fake-phone-number), [mail](https://www.fakepersongenerator.com/fake-mail-generator) | Formatted address, zone, dialing formats and domain | 13 |
| [Employee](https://www.fakepersongenerator.com/fake-employee-generator), [employment](https://www.fakepersongenerator.com/employment-generator), [job](https://www.fakepersongenerator.com/job-title-generator) | Work schedule, employee and manager identifiers, hire date and pay | 14 |
| [Student](https://www.fakepersongenerator.com/fake-student-generator) | Enrollment, degree, GPA, dates and emergency contact | 21 |
| [Customer](https://www.fakepersongenerator.com/fake-customer-generator) | Orders, spending and loyalty | 14 |
| [Social](https://www.fakepersongenerator.com/fake-social-profile-generator), [user](https://www.fakepersongenerator.com/fake-user-generator), [profile](https://www.fakepersongenerator.com/fake-profile) | Account details, handle and audience metrics | 16 |
| [Browser](https://www.fakepersongenerator.com/user-agent-generator), [device ID](https://www.fakepersongenerator.com/device-id-generator), [MAC](https://www.fakepersongenerator.com/mac-address-generator), [serial](https://www.fakepersongenerator.com/serial-number-generator), [VIN](https://www.fakepersongenerator.com/vin-generator), [IMEI](https://www.fakepersongenerator.com/imei-generator) | Device and test references | 9 |

I also reviewed the [identity](https://www.fakepersongenerator.com/fake-identity-generator), [UUID](https://www.fakepersongenerator.com/uuid-generator), [IP](https://www.fakepersongenerator.com/ip-address-generator), [character](https://www.fakepersongenerator.com/fake-character-profile-generator) and [dating profile](https://www.fakepersongenerator.com/fake-dating-profile-generator) pages. The 87 extra fields are selected additions for development forms. Specialized story prompts, dating questions, provider-specific inbox access and bulk result metadata are outside this schema. The payment generator showed a browser verification screen. The separate payment playground continues to use Stripe's test fixtures.

## Limits

The extension generates every record locally. No reference file, third-party photos or database are bundled. The avatar URL is an example string. Real file-input tests use generated initials tiles. The SSN fixture contains zeros. Passport, driver license, plate, VIN, IMEI and tracking references are synthetic test labels. They do not establish identity, device validity, shipment status or deliverability. Coordinates are approximate city points. Offsets are for standard time. These fixtures test input handling and consistency, not verification by an external service.

The end-to-end suite tests the production popup and extension on a local page. It checks the 112 JSON values against the active generated record, all 87 extra fields against the same record, four confirmation checks, profile replacement, undo, wrong values, reset, export, responsive layouts and page requests after initial load.
