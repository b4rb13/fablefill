# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Developers testing their forms in Chrome, including large brokerage applications, short signups and multi-step forms with custom controls.

## Product Purpose

Fablefill applies a consistent synthetic US profile to a test form. Developers can repeat a scenario with a different profile, preserve individual choices, and repair invalid fields in place.

## Operating Context

Developers can open Fablefill over the form in a popup or keep it alongside the page in Chrome’s side panel. The local playground provides reproducible examples of conditional branches, validations and uploads.

## Capabilities and Constraints

- Fill and refill use the selected person. Switching people can optionally refill the current form.
- Keep manual input by default. Explicit field locks take priority when replacing manual values.
- Search by type or keyword, save a mapping, or apply a value to a single field. Custom types use fixed test data or a repeatable pattern per person. Each type can be local or global. Built-in and global mappings can be shared in an explicit website group. Local types and test switches stay on their site.
- Site options control test fixtures and attachments. A page can immediately upload an attachment.
- Fablefill never submits forms. Existing protections for credentials, agreements and sensitive fields apply to every action.
- Chrome stores preferences and favorites locally. Generated profiles are synthetic.

## Evidence on Hand

The README describes installation, data handling and test cases. The playground and Chrome integration tests cover the supported forms and workflows.
