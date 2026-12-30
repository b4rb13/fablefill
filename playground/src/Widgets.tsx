import * as Checkbox from '@radix-ui/react-checkbox'
import * as Popover from '@radix-ui/react-popover'
import * as Radio from '@radix-ui/react-radio-group'
import * as Select from '@radix-ui/react-select'
import { ArrowRight, CalendarDays, Check, ChevronDown, Info, RotateCcw, X } from 'lucide-react'
import { useState } from 'react'
import { DayPicker } from 'react-day-picker'
import { iso, loopback, places, yearsOld } from '../../core/model'
import 'react-day-picker/style.css'
import './widgets.css'

type Values = Record<string, string>
type Field = {
  id: string
  title: string
  type?: 'calendar' | 'password' | 'tel' | 'email' | 'radio' | 'pressed' | 'checkbox' | 'date'
  options?: string[]
  auto?: string
  half?: boolean
  hint?: string
  loose?: boolean
  check?: (value: string) => boolean
  error?: string
}
const bands = [
  'Under $25,000',
  '$25,000 to $50,000',
  '$50,000 to $100,000',
  '$100,000 to $200,000',
  '$200,000 to $300,000',
  '$300,000 to $500,000',
  'Over $500,000',
]
const countries = ['Canada', 'Mexico', 'United Kingdom', 'United States']
const titles = [
  'Identity',
  'Address',
  'Citizenship',
  'Financial profile',
  'Investor profile',
  'Employment',
  'Affiliations',
]
const tips = [
  'Open Test options and set Test ID to 999-12-3456. This masked field rejects zeros. The calendar opens in a separate dialog.',
  'The phone checks its country code on blur. Change its type to Phone · 10 digits to force an error, then switch back and apply the new type.',
  'Choose Visa and fill the form. Lock the citizenship question and Visa Type in Fablefill. Turn on Replace manual values and try Refill unlocked.',
  'These menus render their options outside the form. Income and assets use ranges.',
  'All six menus have the same placeholder. Their captions identify the answers.',
  'The job title has a visible caption with no linked label. Try changing its saved type.',
  !loopback(location.origin)
    ? 'Choose an affiliation and confirm manually. Automatic test answers are available on localhost.'
    : 'These are local test answers. Choose No + confirm for the shorter path or Yes + confirm to reveal a company field.',
]
function steps(v: Values): Field[][] {
  const visa = v.citizenship === 'Visa'
  const nonUS = visa || v.citizenship === 'Green Card / Permanent Resident'
  const company = v.affiliations === 'I work for a financial firm.'
  return [
    [
      { id: 'given_name', title: 'Legal First Name', auto: 'given-name', half: true },
      { id: 'family_name', title: 'Legal Last Name', auto: 'family-name', half: true },
      { id: 'middle_name', title: 'Legal Middle Name', auto: 'additional-name' },
      {
        id: 'date_of_birth',
        title: 'Date of Birth',
        type: 'calendar',
        hint: 'You must be 18 or older.',
        check: (s) => yearsOld(s) >= 18 && yearsOld(s) <= 110,
      },
      {
        id: 'tax_id',
        title: 'SSN/ITIN',
        type: 'password',
        auto: 'off',
        hint: 'Use only the 999 test fixture.',
        error: 'Use 999-12-3456 under Test ID, then fix this field.',
        check: (s) => s.replaceAll('-', '') === '999123456',
      },
    ],
    [
      { id: 'street_address', title: 'Permanent Residential Address', auto: 'address-line1' },
      { id: 'unit', title: 'Unit / Apt #', auto: 'address-line2', half: true },
      { id: 'city', title: 'City', auto: 'address-level2', half: true },
      {
        id: 'state',
        title: 'State Abbr.',
        options: places.map(([, abbr, state]) => state + ' (' + abbr + ')'),
        half: true,
      },
      {
        id: 'postal_code',
        title: 'Postal Code',
        auto: 'postal-code',
        half: true,
        check: (s) =>
          places.some(
            ([city, code, state, zip]) =>
              s === zip && v.city === city && v.state === state + ' (' + code + ')',
          ),
        error: 'Check the city, state and ZIP code.',
      },
      {
        id: 'phone_number',
        title: 'Phone Number',
        auto: 'tel',
        type: 'tel',
        hint: 'Include country code with phone number.',
        check: (s) => /^\+1\d{10}$/.test(s),
        error: 'Start with +1 followed by ten digits.',
      },
      {
        id: 'email_address',
        title: 'Email Address',
        auto: 'email',
        type: 'email',
        check: (s) => s.includes('@'),
      },
    ],
    [
      {
        id: 'citizenship',
        title: 'Are you a citizen of the United States?',
        type: 'radio',
        options: ['Yes', 'Green Card / Permanent Resident', 'Visa'],
      },
      ...(nonUS
        ? [
            { id: 'country_of_birth', title: 'Country of Birth', options: countries },
            {
              id: 'country_of_citizenship',
              title: 'Country of Citizenship',
              options: countries.slice(0, -1),
            },
          ]
        : []),
      ...(visa
        ? [
            { id: 'visa_type', title: 'Visa Type', options: ['F-1', 'H-1B', 'L-1'] },
            {
              id: 'visa_expiration_date',
              title: 'Visa Expiration Date',
              type: 'date' as const,
              hint: 'More than 90 days from today.',
              check: (s: string) => Date.parse(s) > Date.now() + 90 * 86400000,
            },
          ]
        : []),
    ],
    [
      { id: 'income_range', title: 'Annual Household Income', options: bands },
      { id: 'liquid_range', title: 'Investible / Liquid Assets', options: bands },
      {
        id: 'funding_source',
        title: 'Account Funding Source',
        options: [
          'Employment_income',
          'Investments',
          'Inheritance',
          'Business_income',
          'Savings',
          'Family',
        ],
      },
      {
        id: 'employment_status',
        title: 'Employment Status',
        options: ['Employed', 'Unemployed', 'Student', 'Retired'],
      },
    ],
    [
      {
        id: 'time_horizon',
        title: 'Investment time horizon',
        options: ['Under 1 year', '1-2 years', '3-5 years', '6-10 years', 'Over 10 years'],
      },
      {
        id: 'liquidity_needs',
        title: 'Liquidity needs',
        options: ['Very important', 'Important', 'Somewhat important', 'Does not matter'],
      },
      {
        id: 'investment_objective',
        title: 'Investment objective',
        options: ['Growth', 'Preserve wealth', 'Generate income'],
      },
      { id: 'experience', title: 'Experience with stocks', options: ['0', '1-5', 'Over 5'] },
      {
        id: 'risk_tolerance',
        title: 'Risk tolerance',
        options: ['Conservative', 'Moderate', 'Significant Risk'],
      },
      { id: 'total_net_worth_range', title: 'Total net worth', options: bands },
    ],
    [
      { id: 'employer_name', title: 'Name of Employer' },
      { id: 'employer_address', title: 'Employer Address' },
      { id: 'field_307', title: 'Occupation / Job Title', loose: true },
    ],
    [
      {
        id: 'affiliations',
        title: 'Do any of the following apply to you?',
        type: 'pressed',
        options: [
          'I work for a financial firm.',
          'I am a senior political figure.',
          'None of the above apply to me.',
        ],
      },
      ...(company ? [{ id: 'affiliated_company', title: 'Company name' }] : []),
      ...(v.affiliations
        ? [
            {
              id: 'affiliation_confirm',
              title: 'I confirm this test selection is correct.',
              type: 'checkbox' as const,
            },
          ]
        : []),
    ],
  ]
}
function valid(f: Field, v: Values) {
  const value = v[f.id]
  return !!value && (!f.check || f.check(value))
}

function FieldControl({
  field: f,
  value,
  set,
}: {
  field: Field
  value: string
  set: (s: string) => void
}) {
  const [open, toggle] = useState(false)
  const [touched, touch] = useState(false)
  const { id, title, type, options } = f
  const bad = !!value && (type !== 'tel' || touched) && !!f.check && !f.check(value)
  const selected = value && type === 'calendar' ? new Date(value + 'T12:00:00') : undefined
  const now = new Date()
  const clear = value && (type === 'calendar' || type === 'radio' || (options && !type)) && (
    <button
      className="widgetClear"
      aria-label={'Clear ' + title}
      aria-controls={id}
      type="button"
      onClick={() => set('')}
    >
      <X size={14} />
    </button>
  )
  const caption = f.loose ? <span className="loose">{title}</span> : <label htmlFor={id}>{title}</label>
  return (
    <div className={'control' + (f.half ? ' half' : '')}>
      {type === 'radio' ? (
        <>
          <div className="topline">
            <label id="citizenship-question">{title}</label>
            {clear}
          </div>
          <Radio.Root id={id} aria-labelledby="citizenship-question" value={value} onValueChange={set}>
            {options!.map((s, i) => (
              <div className="optionRow" key={s}>
                <Radio.Item id={'citizenship-' + ['us_citizen', 'green_card', 'visa'][i]} value={s}>
                  <Radio.Indicator />
                </Radio.Item>
                <label htmlFor={'citizenship-' + ['us_citizen', 'green_card', 'visa'][i]}>{s}</label>
              </div>
            ))}
          </Radio.Root>
        </>
      ) : type === 'pressed' ? (
        <fieldset>
          <legend>{title}</legend>
          {options!.map((s) => (
            <button
              className="optionRow"
              type="button"
              key={s}
              aria-pressed={value === s}
              onClick={() => set(value === s ? '' : s)}
            >
              <span className="dot" />
              {s}
            </button>
          ))}
        </fieldset>
      ) : type === 'checkbox' ? (
        <div className="optionRow">
          <Checkbox.Root id={id} required checked={!!value} onCheckedChange={(s) => set(s ? 'yes' : '')}>
            <Checkbox.Indicator>
              <Check size={13} />
            </Checkbox.Indicator>
          </Checkbox.Root>
          {caption}
        </div>
      ) : (
        <>
          <div className="topline">
            {caption}
            {clear}
          </div>
          {type === 'calendar' ? (
            <Popover.Root open={open} onOpenChange={toggle}>
              <Popover.Trigger type="button" id={id} className="widgetButton">
                {selected
                  ? value.slice(5, 7) + '/' + value.slice(-2) + '/' + value.slice(0, 4)
                  : 'Select date of birth'}
                <CalendarDays size={17} />
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content className="widgetPanel" align="start" sideOffset={6} aria-label={title}>
                  <DayPicker
                    mode="single"
                    captionLayout="dropdown"
                    reverseYears
                    showOutsideDays
                    startMonth={new Date(now.getFullYear() - 110, 0)}
                    endMonth={new Date(now.getFullYear() - 18, now.getMonth())}
                    defaultMonth={selected ?? new Date(now.getFullYear() - 18, now.getMonth())}
                    disabled={(date) => yearsOld(iso(date)) < 18 || yearsOld(iso(date)) > 110}
                    selected={selected}
                    onSelect={(day) => {
                      if (day) set(iso(day))
                      toggle(false)
                    }}
                  />
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          ) : options ? (
            <Select.Root value={value} onValueChange={set}>
              <Select.Trigger className="widgetButton" id={id}>
                <Select.Value placeholder="Select an answer" />
                <ChevronDown size={17} />
              </Select.Trigger>
              <Select.Portal>
                <Select.Content className="widgetPanel" position="popper" sideOffset={5}>
                  <Select.Viewport>
                    {options.map((s) => (
                      <Select.Item key={s} value={s}>
                        <Select.ItemText>{s}</Select.ItemText>
                        <Select.ItemIndicator>
                          <Check size={15} />
                        </Select.ItemIndicator>
                      </Select.Item>
                    ))}
                  </Select.Viewport>
                </Select.Content>
              </Select.Portal>
            </Select.Root>
          ) : (
            <input
              id={id}
              type={type ?? 'text'}
              autoComplete={f.auto ?? 'off'}
              value={value}
              required
              inputMode={type === 'password' ? 'numeric' : undefined}
              aria-invalid={bad}
              aria-describedby={f.hint || bad ? id + '-hint' : undefined}
              onBlur={() => touch(true)}
              onChange={(e) => set(e.target.value)}
            />
          )}
          {(f.hint || bad) && (
            <small id={id + '-hint'} className={bad ? 'error' : ''}>
              {bad ? f.error : f.hint}
            </small>
          )}
        </>
      )}
    </div>
  )
}

export function Widgets() {
  const [v, update] = useState<Values>({})
  const [step, go] = useState(0)
  const [done, finish] = useState(false)
  const groups = steps(v)
  const fields = groups[step]
  const completed = groups.map((group) => group.every((f) => valid(f, v)))
  const last = step === titles.length - 1
  const next = () => {
    if (!completed[step]) return
    if (last && completed.every(Boolean)) finish(true)
    else go(last ? completed.indexOf(false) : step + 1)
  }
  return (
    <>
      <section className="card sheet widgets">
        <div className="topline">
          <h2>{titles[step]}</h2>
          <button
            className="reset"
            onClick={() => {
              update({})
              go(0)
              finish(false)
            }}
          >
            <RotateCcw size={15} />
            Reset
          </button>
        </div>
        <p className="desc">Step {step + 1} of 7 · Custom controls</p>
        <form
          key={step}
          aria-label={titles[step]}
          data-fablefill="simulation"
          onSubmit={(e) => {
            e.preventDefault()
            next()
          }}
        >
          <div className="grid">
            {fields.map((f) => (
              <FieldControl
                key={f.id}
                field={f}
                value={v[f.id] ?? ''}
                set={(value) => {
                  finish(false)
                  update((prev) => ({
                    ...prev,
                    [f.id]: value,
                    ...(f.id === 'affiliations' ? { affiliation_confirm: '' } : {}),
                  }))
                }}
              />
            ))}
          </div>
          <div className="submit">
            <span role="status" className={completed[step] ? 'ok' : ''}>
              {done
                ? 'All checks passed'
                : fields.filter((f) => valid(f, v)).length + ' / ' + fields.length + ' valid'}
            </span>
            <button className="primary" disabled={!completed[step]}>
              {last ? 'Check all steps' : 'Continue'}
              <ArrowRight size={16} />
            </button>
          </div>
        </form>
      </section>
      <aside className="inspector">
        <section className="card rules widgetSteps">
          <div className="topline">
            <h3>Application</h3>
            <div className="count">{completed.filter(Boolean).length} / 7</div>
          </div>
          {titles.map((title, i) => (
            <button
              key={title}
              aria-current={i === step ? 'step' : undefined}
              onClick={() => {
                go(i)
                finish(false)
              }}
            >
              <span className={completed[i] ? 'pass' : ''}>
                {completed[i] ? <Check size={13} /> : i + 1}
              </span>
              {title}
            </button>
          ))}
        </section>
        <div className="tip">
          <div>
            <Info size={17} />
            Testing tip
          </div>
          <p>{tips[step]}</p>
        </div>
      </aside>
    </>
  )
}
