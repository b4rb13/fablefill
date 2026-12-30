import { iso, places, yearsOld } from '../../../core/model'

export type Answers = Record<string, string>
export type Evidence = { error: string; bytes?: Uint8Array; info?: string }
export type Field = {
  name: string
  label: string
  type?: 'text' | 'email' | 'date' | 'tel' | 'number' | 'select' | 'radio' | 'checkbox' | 'file'
  auto?: string
  hint?: string
  placeholder?: string
  options?: string[]
  min?: string
  max?: string
  step?: number
  full?: boolean
  optional?: boolean
  pattern?: string
  accept?: string
  check?: (value: string, answers: Answers) => string | false
}
type Section = { name: string; title: string; fields: Field[]; intro?: string }
const select = (name: string, label: string, options: string[], auto?: string): Field => ({
  name,
  label,
  options,
  type: 'select',
  auto,
})
const amount = (name: string, label: string, min = 0, max = 100000000, step = 1): Field => ({
  name,
  label,
  type: 'number',
  min: String(min),
  max: String(max),
  step,
})
const checkBox = (name: string, label: string, optional = true): Field => ({
  name,
  label,
  optional,
  full: true,
  type: 'checkbox',
})
const disclosure = (name: string, label: string): Field => ({
  name,
  label,
  full: true,
  type: 'radio',
  options: ['Yes', 'No'],
})
const attachment = (name: string, label: string, accept = '.pdf,application/pdf'): Field => ({
  name,
  label,
  type: 'file',
  accept,
  full: accept.includes('pdf'),
  hint: accept.includes('pdf')
    ? 'PDF · up to 2 MB'
    : (accept === 'image/jpeg' ? 'JPEG only' : 'JPEG or PNG') + ' · 256–2048 px · up to 1 MB',
})
const incomeBands = ['Under $50,000', '$50,000 – $99,999', '$100,000 – $249,999', '$250,000 or more']
const nameCheck = (s: string) =>
  !/^[\p{L}\p{M}][\p{L}\p{M} .’'-]{0,63}$/u.test(s.trim()) && 'Use a name of up to 64 characters.'
const phonePattern = '\\([0-9]{3}\\) [0-9]{3}-[0-9]{4}'
const phoneCheck = (s: string) => !/^\(\d{3}\) \d{3}-\d{4}$/.test(s) && 'Use (415) 555-0123 format.'
const atAge = (years: number) => {
  const d = new Date()
  const y = d.getFullYear() - years
  return iso(
    new Date(y, d.getMonth(), Math.min(d.getDate(), new Date(y, d.getMonth() + 1, 0).getDate())),
  )
}

function address(mailing = false): Field[] {
  const prefix = mailing ? 'mailing' : 'home'
  const token = mailing ? 'section-mail ' : 'section-home '
  const line = mailing ? 'Mailing' : 'Residential'
  return [
    {
      name: prefix + 'Street',
      label: line + ' street address',
      auto: token + 'address-line1',
      full: true,
      placeholder: '123 Example Lane',
      check: (s, v) =>
        !mailing && /\bp\.?\s*o\.?\s*box/i.test(s)
          ? 'Use a physical address.'
          : !/\d.*\s\S/.test(s)
            ? 'Enter a street number and name.'
            : mailing && s.toLowerCase() === v.homeStreet?.toLowerCase()
              ? 'Enter a different mailing address.'
              : false,
    },
    { name: prefix + 'Unit', label: 'Apt or suite', auto: token + 'address-line2', optional: true },
    select(
      prefix + 'State',
      'State',
      places.map((p) => p[2]),
      token + 'address-level1',
    ),
    { name: prefix + 'City', label: 'City', type: 'select', auto: token + 'address-level2' },
    {
      name: prefix + 'Zip',
      label: 'ZIP code',
      auto: token + 'postal-code',
      pattern: '[0-9]{5}',
      placeholder: '94103',
      check: (s, v) =>
        s !== places.find((p) => p[2] === v[prefix + 'State'])?.[3] &&
        'Use the ZIP for the selected city.',
    },
  ]
}
export function sections(v: Answers): Section[] {
  const work = v.employmentStatus
  const working = ['Employed', 'Self-employed'].includes(work)
  return [
    {
      name: 'identity',
      title: 'Personal information',
      fields: [
        { name: 'firstName', label: 'Legal first name', auto: 'given-name', check: nameCheck },
        { name: 'lastName', label: 'Legal last name', auto: 'family-name', check: nameCheck },
        {
          name: 'middleName',
          label: 'Middle initial',
          auto: 'additional-name',
          optional: true,
          pattern: '[A-Za-z]',
          check: (s) => !/^[A-Za-z]$/.test(s) && 'Enter one initial.',
        },
        {
          name: 'birthDate',
          label: 'Date of birth',
          type: 'date',
          auto: 'bday',
          min: atAge(110),
          max: atAge(18),
          check: (s) => (s < atAge(110) || s > atAge(18)) && 'Use a birthday from 18 to 110 years ago.',
        },
        select('citizenship', 'Country of citizenship', [
          'Canada',
          'Mexico',
          'United States',
          'United Kingdom',
        ]),
        select('taxResidence', 'Tax residence', ['United States', 'Canada']),
        {
          name: 'ssn',
          label: 'Test SSN',
          pattern: '000-00-0000',
          placeholder: '000-00-0000',
          hint: 'Only the all-zero test value works.',
          check: (s) => s !== '000-00-0000' && 'Use 000-00-0000 for this simulation.',
        },
        {
          name: 'ssnLast4',
          label: 'Confirm SSN last 4',
          pattern: '0000',
          placeholder: '0000',
          check: (s) => s !== '0000' && 'Use the four test digits 0000.',
        },
        select('maritalStatus', 'Marital status', ['Married', 'Single', 'Divorced', 'Widowed']),
        amount('dependents', 'Dependents', 0, 15),
      ],
    },
    {
      name: 'contact',
      title: 'Contact & residence',
      intro: 'Use one of the eight US locations available in the playground.',
      fields: [
        { name: 'email', label: 'Email address', auto: 'section-applicant email', type: 'email' },
        {
          name: 'confirmEmail',
          label: 'Confirm email',
          auto: 'section-applicant email',
          type: 'email',
          check: (s, v) => s !== v.email && 'Email addresses must match.',
        },
        {
          name: 'mobile',
          label: 'Mobile phone',
          auto: 'section-applicant tel',
          type: 'tel',
          placeholder: '(415) 555-0123',
          pattern: phonePattern,
          check: phoneCheck,
        },
        select('country', 'Country of residence', ['United States'], 'section-home country-name'),
        ...address(),
        checkBox('differentAddress', 'Send mail to a different address'),
        ...(v.differentAddress ? address(true) : []),
      ],
    },
    {
      name: 'work',
      title: 'Employment',
      fields: [
        {
          ...select('employmentStatus', 'Employment status', [
            'Retired',
            'Employed',
            'Self-employed',
            'Student',
            'Unemployed',
          ]),
          full: true,
        },
        ...(working
          ? [
              {
                name: 'employerName',
                label: work === 'Self-employed' ? 'Business name' : 'Employer name',
                auto: 'organization',
              },
              { name: 'jobTitle', label: 'Occupation', auto: 'organization-title' },
              select('industry', 'Industry', [
                'Technology',
                'Education',
                'Design',
                'Healthcare',
                'Finance',
              ]),
              {
                ...amount('yearsEmployed', 'Years in this role', 0, 92),
                check: (s: string, v: Answers) =>
                  !!v.birthDate &&
                  +s > yearsOld(v.birthDate) - 18 &&
                  'Years in role exceed adult years.',
              },
              {
                name: 'employerAddress',
                label: 'Employer street address',
                full: true,
                auto: 'section-work address-line1',
                check: (s: string) => !/\d.*\s\S/.test(s) && 'Enter a street number and name.',
              },
            ]
          : []),
        ...(work === 'Retired'
          ? [
              {
                name: 'retirementYear',
                label: 'Year of retirement',
                type: 'number' as const,
                min: '1900',
                max: String(new Date().getFullYear()),
                check: (s: string, v: Answers) =>
                  !!v.birthDate &&
                  +s < +v.birthDate.slice(0, 4) + 18 &&
                  'Retirement must follow the 18th birthday.',
              },
            ]
          : []),
        ...(work === 'Student' ? [{ name: 'schoolName', label: 'School name' }] : []),
      ],
    },
    {
      name: 'money',
      title: 'Financial profile',
      intro: 'Enter whole US dollars. Liquid assets are a subset of total net worth.',
      fields: [
        amount('annualIncome', 'Annual income ($)'),
        {
          ...select('incomeBand', 'Annual income range', incomeBands),
          check: (s, v) =>
            s !== incomeBands[[50000, 100000, 250000].filter((n) => +v.annualIncome >= n).length] &&
            'Pick the range containing the annual income.',
        },
        amount('netWorth', 'Total net worth ($)', 100),
        {
          ...amount('liquidNetWorth', 'Liquid net worth ($)', 100),
          check: (s, v) => +s > +v.netWorth && 'Liquid assets cannot exceed total net worth.',
        },
        {
          ...amount('initialDeposit', 'Initial deposit ($)', 100, 1000000, 100),
          check: (s, v) => +s > +v.liquidNetWorth && 'Deposit cannot exceed liquid assets.',
          hint: 'Multiples of $100.',
        },
        {
          ...select('fundingSource', 'Source of funds', [
            'Employment income',
            'Personal savings',
            'Pension',
            'Inheritance',
            'Business income',
          ]),
          check: (s) =>
            s === 'Employment income' &&
            !working &&
            'Choose a funding source consistent with employment.',
        },
      ],
    },
    {
      name: 'investing',
      title: 'Investment preferences',
      fields: [
        select('investmentObjective', 'Investment objective', [
          'Capital preservation',
          'Income',
          'Growth',
          'Speculation',
        ]),
        select('riskTolerance', 'Risk tolerance', ['Low', 'Moderate', 'High']),
        select('timeHorizon', 'Time horizon', ['Under 1 year', '1–3 years', '4–7 years', '8+ years']),
        select('liquidityNeeds', 'Liquidity needs', ['High', 'Moderate', 'Low']),
        {
          ...amount('experienceYears', 'Years of investing experience', 0, 92),
          check: (s, v) =>
            !!v.birthDate && +s > yearsOld(v.birthDate) - 18 && 'Experience cannot exceed adult years.',
        },
        select('tradingFrequency', 'Trading frequency', ['Never', 'Occasionally', 'Monthly', 'Weekly']),
      ],
    },
    {
      name: 'trusted',
      title: 'Trusted contact',
      intro: 'Optional. Add a second person to test repeated name, email and phone fields.',
      fields: [
        checkBox('addContact', 'Add a trusted contact'),
        ...(v.addContact
          ? [
              {
                name: 'trustedFirst',
                label: 'First name',
                auto: 'section-trusted given-name',
                check: nameCheck,
              },
              {
                name: 'trustedLast',
                label: 'Last name',
                auto: 'section-trusted family-name',
                check: (s: string, v: Answers) =>
                  nameCheck(s) ||
                  (s === v.lastName && v.trustedFirst === v.firstName && 'Choose a different person.'),
              },
              select('relationship', 'Relationship', ['Friend', 'Sibling', 'Parent', 'Spouse']),
              {
                name: 'trustedEmail',
                label: 'Contact email',
                auto: 'section-trusted email',
                type: 'email' as const,
                check: (s: string, v: Answers) =>
                  s.toLowerCase() === v.email?.toLowerCase() && 'Use a different email.',
              },
              {
                name: 'trustedPhone',
                label: 'Contact phone',
                auto: 'section-trusted tel',
                type: 'tel' as const,
                pattern: phonePattern,
                placeholder: '(415) 555-0123',
                check: (s: string, v: Answers) =>
                  phoneCheck(s) || (s === v.mobile && 'Use a different phone.'),
              },
              checkBox('contactAdult', 'I confirm the test contact is 18 or older.', false),
            ]
          : []),
      ],
    },
    {
      name: 'disclosures',
      title: 'Disclosures',
      intro: 'Choose a test answer in Fablefill or answer here. Yes opens a follow-up.',
      fields: [
        disclosure('brokerAffiliation', 'Are you affiliated with a broker-dealer?'),
        ...(v.brokerAffiliation === 'Yes'
          ? [{ name: 'firmName', label: 'Affiliated firm name', full: true }]
          : []),
        disclosure('controlPerson', 'Do you control a publicly traded company?'),
        ...(v.controlPerson === 'Yes'
          ? [
              {
                name: 'stockSymbol',
                label: 'Ticker symbol',
                pattern: '[A-Z]{1,5}',
                check: (s: string) => !/^[A-Z]{1,5}$/.test(s) && 'Enter 1–5 uppercase letters.',
              },
            ]
          : []),
        disclosure('politicallyExposed', 'Are you a politically exposed person?'),
        ...(v.politicallyExposed === 'Yes'
          ? [{ name: 'publicRole', label: 'Public position', full: true }]
          : []),
      ],
    },
    {
      name: 'documents',
      title: 'Supporting documents',
      intro: 'Use test files only. The two sides must be different images. Files stay in this tab.',
      fields: [
        attachment('idFront', 'ID front · sample image', 'image/png,image/jpeg'),
        attachment('idBack', 'ID back · sample image', 'image/jpeg'),
        attachment('proofAddress', 'Proof of address'),
        ...(v.brokerAffiliation === 'Yes' ? [attachment('firmLetter', 'Firm letter')] : []),
        checkBox('consent', 'I confirm this application contains fictional test data only.', false),
      ],
    },
  ]
}

export function issue(f: Field, v: Answers, docs: Record<string, Evidence>): string {
  const value = v[f.name] || ''
  if (!value.trim())
    return f.optional
      ? ''
      : f.type === 'file'
        ? 'Choose a test file.'
        : f.type === 'checkbox'
          ? 'Check this box to proceed.'
          : 'This field is required.'
  if (
    f.type === 'email' &&
    !/^[\w.!#$%&'*+/=?^`{|}~-]+@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i.test(value)
  )
    return 'Enter a complete email address.'
  if (f.type === 'file') {
    const doc = docs[f.name]
    if (!doc || doc.error) return doc?.error || 'Checking file…'
    const compare =
      f.name === 'idBack'
        ? docs.idFront
        : f.name === 'firmLetter'
          ? docs.proofAddress
          : f.name === 'proofAddress'
            ? docs.rejectedProof
            : undefined
    if (
      doc.bytes &&
      compare?.bytes &&
      doc.bytes.length === compare.bytes.length &&
      doc.bytes.every((b, i) => b === compare.bytes![i])
    )
      return f.name === 'proofAddress'
        ? 'That PDF was rejected. Attach a different file.'
        : 'Attach a different file.'
  }
  if (f.type === 'number') {
    if (!Number.isInteger(+value) || +value < Number(f.min) || +value > Number(f.max))
      return 'Enter a whole number from ' + f.min + ' to ' + f.max + '.'
    if (f.step && (+value - Number(f.min)) % f.step) return 'Use increments of ' + f.step + '.'
  }
  return f.check?.(value, v) || ''
}

export async function checkDocument(file: File, accept: string): Promise<Evidence> {
  const pdf = accept.includes('pdf')
  if (!file.size || file.size > (pdf ? 2 : 1) * 1024 * 1024)
    return { error: 'File is empty or too large.' }
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (pdf) {
    const decode = new TextDecoder()
    if (
      !/\.pdf$/i.test(file.name) ||
      file.type !== 'application/pdf' ||
      !decode.decode(bytes.slice(0, 8)).startsWith('%PDF-') ||
      !decode.decode(bytes.slice(-1024)).includes('%%EOF')
    )
      return { error: 'Choose a PDF with a valid header and end marker.' }
    return { error: '', bytes, info: 'PDF' }
  }
  const type =
    bytes[0] === 0xff && bytes[1] === 0xd8
      ? 'image/jpeg'
      : bytes[0] === 137 && bytes[1] === 80
        ? 'image/png'
        : ''
  if (!type || type !== file.type || !accept.includes(type))
    return { error: accept === 'image/jpeg' ? 'Choose a JPEG image.' : 'Choose a PNG or JPEG image.' }
  const bitmap = await createImageBitmap(file)
  const { width, height } = bitmap
  bitmap.close()
  if (Math.min(width, height) < 256 || Math.max(width, height) > 2048)
    return { error: 'Both dimensions must be 256–2048 pixels.' }
  return { error: '', bytes, info: width + ' × ' + height + ' px' }
}
