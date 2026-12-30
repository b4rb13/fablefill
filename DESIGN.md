---
name: Fablefill popup
description: A ruled register of the current person, form fields and locks in Chrome.
colors:
  ink: "#152037"
  text: "#344159"
  muted: "#596880"
  rule: "#e3e8ef"
  edge: "#cbd3e0"
  wash: "#f6f8fb"
  hover: "#edf1f7"
  paper: "#ffffff"
  blue: "#2c52df"
  accent: "#2147c9"
  pale: "#eef3ff"
  green: "#137358"
  warning: "#a23911"
typography:
  name: { fontFamily: "Inter, system-ui, sans-serif", fontSize: "16px", fontWeight: 650, lineHeight: 1.4, letterSpacing: "-0.03em" }
  heading: { fontSize: "15px", fontWeight: 630, lineHeight: 1.2, letterSpacing: "-0.025em" }
  body: { fontFamily: "Inter, system-ui, sans-serif", fontSize: "13px", fontWeight: 400, lineHeight: 1.4 }
  field: { fontSize: "13px", fontWeight: 565, letterSpacing: "-0.014em" }
  action: { fontSize: "13px", fontWeight: 590 }
  caption: { fontSize: "12px", fontWeight: 440, lineHeight: 1.45 }
  status: { fontSize: "11.5px", fontWeight: 440, lineHeight: 1.45 }
rounded:
  count: "6px"
  control: "7px"
  action: "8px"
  initials: "50%"
spacing:
  gutter: "18px"
  column: "4px"
  actions: "8px"
components:
  button-primary: { backgroundColor: "{colors.blue}", textColor: "{colors.paper}", typography: "{typography.action}", rounded: "{rounded.action}", height: "40px", padding: "0 12px" }
  button-secondary: { backgroundColor: "{colors.paper}", textColor: "{colors.text}", typography: "{typography.action}", rounded: "{rounded.action}", height: "40px", padding: "0 12px" }
  icon: { textColor: "{colors.muted}", size: "32px", rounded: "{rounded.control}" }
  filter-active: { textColor: "{colors.accent}" }
  field-type: { backgroundColor: "{colors.wash}", textColor: "{colors.text}", height: "30px", rounded: "{rounded.control}" }
  field-locked: { backgroundColor: "{colors.pale}", padding: "5px 12px 5px 18px" }
  identity: { backgroundColor: "{colors.wash}", padding: "13px 18px" }
---

# Design System: Fablefill popup

## Overview

**Creative North Star: "Identity register"**

The popup puts the site and selected person above a ruled list of fields. Each row reads left to right from the field name and status to the type, fill control and lock.

The list scrolls between the filters and the footer. A developer can check what will change and refill the form without losing sight of the active person.

**Key Characteristics**

- Tinted initials identify the person.
- Fixed columns align controls across rows.
- Solid cobalt marks the primary action.

## Colors

The tokens above describe Light with Regular styling. The popup also supports Dark, Sage and Dusk. Each palette in `entrypoints/popup/appearance.css` supplies the surface, action, text and status colors for the popup and its theme swatch.

**The Lock Rule.** A locked field combines a tinted row, a closed padlock and the word “Locked”. Its picker and Fill or Replace button stay in place and become disabled.

Blue marks the primary action and active filter underline. The darker accent carries selected text. Green identifies generated values and successful copies. Rust flags errors and items to review.

Dark ink carries names and field labels. Muted text carries site, location and field details. A light wash separates the person from the white register.

## Typography

Variable Inter uses tabular figures for counts. The active name and subpage titles lead at 16px. Section headings follow at 15px. Medium field labels sit above smaller, lighter status text. Long labels wrap to two lines.

## Layout

Style and theme vary independently. Minimal puts field status inline where it fits and reduces row height. Rounded uses inset rows with more space between them and pill-shaped actions. The preview in Preferences uses the popup's field component with interaction disabled.

The popup starts at 458px wide, fills wider viewports and caps its height at 590px. The name column flexes beside a 138px type column, a 58px Fill or Replace button and a 32px lock. Rows start at 53px tall.

The side panel uses the full height of the browser’s side area. At 430px wide or less, the field name and status move above the type, single-field action and lock. The refill actions remain at the bottom. Appearance settings apply to both surfaces.

At heights up to 525px the header, person, filters and footer tighten and rows start at 49px. Up to 420px the person, form selector, hint and issues list take less space again.

## Elevation & Depth

Thin rules separate entries. A stronger border anchors the flat white footer. Keyboard focus uses a 2px cobalt outline. Search shows an inset line below the input.

## Shapes

Circular initials sit beside the name. Counts have the smallest corners, followed by pickers and icon controls, then action buttons. Full-width rows keep square edges.

## Components

- **Identity.** A 41px monogram sits beside the name, age and location. Saved people show email on the second line. Profile values wrap beside a 123px label column.
- **Filters.** All fields, To do and Locked show counts. A blue underline marks the current filter. Search opens below the filters.
- **Field.** Hover reveals the picker border. The label underlines on hover and takes you to the field on the page. Only the padlock moves when it closes. Reduced motion suppresses transitions and animations.
- **Type picker.** Search takes focus when the list opens. The current type has a checkmark. The highlighted result follows the keyboard or pointer. Each result names its source. Choosing a type saves a rule. Fill and Replace act on one field immediately.
- **Custom fields.** The picker and Preferences share the same editor. A pattern shows a live example for the current person. The editor shows the scope and includes a Make global checkbox. A globe and Global label distinguish shared types in the library. Picker results identify the scope and value type.
- **Actions.** Fill, fix or apply takes the flexible slot. Refill switches from outlined to solid blue when the first action is disabled and refill is available. Undo stays at the right. Disabled actions use muted colors.

## Do's and Don'ts

### Do:

- **Do** align the brand, person, field labels and footer to the 18px left gutter.
- **Do** keep the lock in the last 32px column.

### Don't:

- **Don't** use color alone to indicate a lock.
- **Don't** scroll the fill actions away with the field list.
