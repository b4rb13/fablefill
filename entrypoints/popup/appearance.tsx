import React, { useState } from 'react'
import { AlignJustify, Check, List, RectangleHorizontal } from 'lucide-react'
import type { Field, State } from '../../core/model'
import { FieldRow } from './fields'

const themes = ['Light', 'Dark', 'Sage', 'Dusk'] as const
const styles = ['Regular', 'Minimal', 'Rounded'] as const
const icons = { Regular: List, Minimal: AlignJustify, Rounded: RectangleHorizontal }
export type Appearance = { theme: (typeof themes)[number]; style: (typeof styles)[number] }

// Appearance belongs to the popup. Saving it must never run the person
// preferences command, which can generate a profile and refill a page.
export async function loadAppearance(): Promise<Appearance> {
  const saved = await chrome.storage.local
    .get<{ appearance?: Partial<Appearance> }>('appearance')
    .then((data) => data.appearance)
    .catch(() => null)
  return {
    theme: themes.find((t) => t === saved?.theme) ?? 'Light',
    style: styles.find((s) => s === saved?.style) ?? 'Regular',
  }
}

const sample: Field = {
  id: 0,
  key: '',
  label: 'First name',
  kind: 'first',
  generated: true,
  filled: true,
  locked: false,
  file: false,
  custom: false,
  protected: false,
}
const preview = [
  sample,
  { ...sample, id: 1, label: 'Email address', kind: 'email', locked: true },
] satisfies Field[]

export function AppearancePicker({
  state,
  appearance,
  change,
}: {
  state: State
  appearance: Appearance
  change: (appearance: Appearance) => void
}) {
  const [failed, setFailed] = useState(false)
  async function apply(next: Appearance) {
    change(next)
    setFailed(false)
    try {
      await chrome.storage.local.set({ appearance: next })
    } catch {
      setFailed(true)
    }
  }
  return (
    <div className="appearance">
      <fieldset>
        <legend>Theme</legend>
        <div className="theme-options">
          {themes.map((theme) => (
            <label key={theme}>
              <input
                type="radio"
                name="theme"
                value={theme}
                checked={appearance.theme === theme}
                onChange={() => apply({ ...appearance, theme })}
              />
              <span className="swatch" data-theme={theme} aria-hidden="true">
                <span>Aa</span>
                <i />
                <i />
              </span>
              <span className="choice-name">
                {theme}
                {appearance.theme === theme && <Check size={14} />}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Style</legend>
        <div className="style-options">
          {styles.map((style) => {
            const Icon = icons[style]
            return (
              <label key={style}>
                <input
                  type="radio"
                  name="style"
                  value={style}
                  checked={appearance.style === style}
                  onChange={() => apply({ ...appearance, style })}
                />
                <Icon size={16} aria-hidden="true" />
                {style}
              </label>
            )
          })}
        </div>
      </fieldset>
      <section>
        <h2>Preview</h2>
        <div className="preview" inert>
          {preview.map((field) => (
            <FieldRow key={field.id} field={field} state={state} send={async () => false} />
          ))}
        </div>
      </section>
      {failed ? (
        <p role="alert" className="warn">
          Couldn’t save this appearance. <button onClick={() => apply(appearance)}>Try again</button>
        </p>
      ) : (
        <p>Changes save automatically and apply to Fablefill on every site.</p>
      )}
    </div>
  )
}
