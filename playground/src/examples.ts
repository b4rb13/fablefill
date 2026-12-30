import {
  UserPlus,
  CalendarDays,
  Landmark,
  BookUser,
  ContactRound,
  MapPinned,
  BriefcaseBusiness,
  CreditCard,
  Paperclip,
  Layers,
  FlaskConical,
  Braces,
  type LucideIcon,
} from 'lucide-react'
import { iso, places } from '../../core/model'

export type Input = {
  name: string
  label: string
  placeholder?: string
  type?: string
  auto?: string
  hint?: string
  pattern?: string
  min?: string
  max?: string
  minLength?: number
  maxLength?: number
  step?: string
  options?: string[]
  half?: boolean
  initial?: string
  readOnly?: boolean
  accept?: string
  rule: string
  error?: string
}
export type Example = {
  slug: string
  icon: LucideIcon
  name: string
  title: string
  desc: string
  inputs: Input[]
  tip?: string
}
const cutoff = (age: number) => {
  const date = new Date()
  date.setFullYear(date.getFullYear() - age)
  return iso(date)
}
const first: Input = {
  name: 'firstName',
  label: 'First name',
  auto: 'given-name',
  half: true,
  placeholder: 'Alex',
  rule: 'First name',
  maxLength: 40,
}
const last: Input = {
  name: 'lastName',
  label: 'Last name',
  auto: 'family-name',
  half: true,
  placeholder: 'Morgan',
  rule: 'Last name',
  maxLength: 60,
}
const email: Input = {
  name: 'email',
  label: 'Email address',
  type: 'email',
  auto: 'email',
  placeholder: 'alex@example.com',
  rule: 'Valid email address',
  error: 'Enter a valid email address.',
}
const birthday: Input = {
  name: 'birthDate',
  label: 'Date of birth',
  type: 'date',
  auto: 'bday',
  min: cutoff(100),
  max: cutoff(21),
  hint: 'Must be 21 or older.',
  rule: 'Age 21 to 100',
  error: 'Choose a birthday between ' + cutoff(100) + ' and ' + cutoff(21) + '.',
}
const fullName: Input = {
  name: 'fullName',
  label: 'Full name',
  auto: 'name',
  placeholder: 'Alex Morgan',
  rule: 'First and last name',
  pattern: '.+ .+',
  error: 'Include a first and last name.',
}
const street: Input = {
  name: 'street',
  label: 'Street address',
  auto: 'address-line1',
  placeholder: '123 Example Lane',
  rule: 'House number and street',
  pattern: '[0-9]+ .+',
}
const city: Input = {
  name: 'city',
  label: 'City',
  auto: 'address-level2',
  placeholder: 'San Francisco',
  rule: 'City matches state',
}
const state: Input = {
  name: 'state',
  label: 'State',
  auto: 'address-level1',
  type: 'select',
  options: places.map((p) => p[2]),
  half: true,
  rule: 'Supported state',
}
const zip: Input = {
  name: 'zip',
  label: 'ZIP code',
  auto: 'postal-code',
  pattern: '[0-9]{5}',
  maxLength: 5,
  half: true,
  placeholder: '94103',
  rule: 'ZIP matches city',
}
const company: Input = {
  name: 'company',
  label: 'Company name',
  auto: 'organization',
  placeholder: 'Example Inc.',
  rule: 'Company name',
}
const title: Input = {
  name: 'title',
  label: 'Job title',
  auto: 'organization-title',
  placeholder: 'Product Designer',
  rule: 'Job title',
}
const salary: Input = {
  name: 'salary',
  label: 'Annual salary (USD)',
  type: 'number',
  min: '20000',
  max: '500000',
  step: '1000',
  placeholder: '85,000',
  rule: '$20k–$500k in $1k steps',
  error: 'Use a multiple of 1,000 between 20,000 and 500,000.',
}
export const steps: Input[][] = [
  [first, last, email, birthday],
  [street, city, state, zip],
  [fullName, { ...email, label: 'Confirm email address' }, company, title, salary],
]
export const examples: Example[] = [
  {
    slug: 'signup',
    name: 'Account signup',
    icon: UserPlus,
    title: 'Account signup',
    desc: 'Test a registration form with password matching.',
    inputs: [
      first,
      last,
      email,
      {
        name: 'username',
        label: 'Username',
        auto: 'username',
        placeholder: 'alexmorgan',
        minLength: 4,
        maxLength: 20,
        pattern: '[a-zA-Z][a-zA-Z0-9_]{3,19}',
        rule: 'Username format',
        hint: '4–20 characters. Start with a letter and use letters, numbers or underscores.',
        error: 'Use 4–20 characters, starting with a letter.',
      },
      {
        name: 'password',
        label: 'Password',
        type: 'password',
        auto: 'new-password',
        placeholder: 'Create a password',
        minLength: 12,
        pattern: '(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{12,}',
        rule: 'Password strength',
        hint: 'At least 12 characters with uppercase, lowercase, number and symbol.',
        error: 'Include all four character types and at least 12 characters.',
      },
      {
        name: 'confirmPassword',
        label: 'Confirm password',
        type: 'password',
        auto: 'new-password',
        placeholder: 'Repeat your password',
        rule: 'Passwords match',
      },
    ],
  },
  {
    slug: 'brokerage',
    name: 'Brokerage',
    title: 'Brokerage application',
    icon: Landmark,
    desc: 'Individual cash account',
    inputs: [],
  },
  {
    slug: 'widgets',
    name: 'Custom controls',
    title: 'Custom controls',
    icon: CalendarDays,
    desc: 'Seven-step onboarding',
    inputs: [],
  },
  {
    slug: 'profile',
    name: 'Full profile',
    title: 'Full person profile',
    desc: 'Extended test data',
    icon: BookUser,
    inputs: [],
  },
  {
    slug: 'personal',
    name: 'Personal details',
    icon: ContactRound,
    title: 'Personal details',
    desc: 'Check age limits, phone formatting and identity fields.',
    inputs: [
      fullName,
      birthday,
      {
        name: 'mobile',
        label: 'Mobile number',
        type: 'tel',
        auto: 'tel',
        pattern: '\\([0-9]{3}\\) [0-9]{3}-[0-9]{4}',
        placeholder: '(415) 555-0123',
        rule: 'US phone format',
        error: 'Use (415) 555-0123 format.',
      },
      {
        name: 'backupPhone',
        label: 'Phone without country code',
        type: 'tel',
        auto: 'tel-national',
        pattern: '[0-9]{10}',
        maxLength: 10,
        placeholder: '4155550123',
        rule: 'Same phone, 10 digits',
      },
      {
        name: 'gender',
        label: 'Gender',
        type: 'radio',
        options: ['Female', 'Male', 'Other'],
        rule: 'One radio option',
      },
      {
        name: 'bio',
        label: 'Short bio',
        type: 'textarea',
        minLength: 40,
        maxLength: 200,
        placeholder: 'A little about yourself…',
        rule: 'Bio of 40–200 characters',
      },
    ],
  },
  {
    slug: 'address',
    name: 'Address',
    icon: MapPinned,
    title: 'Shipping address',
    desc: 'Check that related fields describe a single US location.',
    inputs: [
      {
        name: 'country',
        label: 'Country',
        auto: 'country-name',
        type: 'select',
        options: ['United States', 'Canada'],
        rule: 'United States',
      },
      street,
      city,
      state,
      zip,
      {
        name: 'phone',
        label: 'Phone with country code',
        type: 'tel',
        pattern: '\\+1[0-9]{10}',
        placeholder: '+14155550123',
        rule: 'US international format',
      },
    ],
    tip: 'Use one of the eight supported cities in Preferences. Change the ZIP to see the cross-field check fail.',
  },
  {
    slug: 'employment',
    name: 'Employment',
    icon: BriefcaseBusiness,
    title: 'Employment',
    desc: 'Test dropdowns, numeric limits and dependent values.',
    inputs: [
      company,
      title,
      {
        name: 'industry',
        label: 'Industry',
        type: 'select',
        options: ['Technology', 'Design', 'Education', 'Healthcare', 'Finance'],
        rule: 'Industry selected',
      },
      {
        name: 'website',
        label: 'Company website',
        type: 'url',
        auto: 'url',
        placeholder: 'https://example.com',
        rule: 'Valid URL',
      },
      salary,
      {
        name: 'monthlyIncome',
        label: 'Monthly income (USD)',
        type: 'number',
        min: '1',
        placeholder: '7083',
        rule: 'Matches annual salary',
      },
    ],
  },
  {
    slug: 'payments',
    name: 'Sandbox payment',
    icon: CreditCard,
    title: 'Sandbox payment',
    desc: 'Use Stripe test values only. This page never charges a card.',
    tip: 'In Fablefill preferences, enable Stripe sandbox cards and test SSNs for this site. Use only test data. The SSN field expects nine zeros.',
    inputs: [
      fullName,
      {
        name: 'cardNumber',
        label: 'Card number',
        auto: 'cc-number',
        pattern: '4242424242424242',
        maxLength: 16,
        placeholder: '4242 repeated four times',
        rule: 'Stripe test card only',
      },
      {
        name: 'expiry',
        label: 'Expiry date',
        auto: 'cc-exp',
        placeholder: 'MM/YY',
        pattern: '(0[1-9]|1[0-2])/[0-9]{2}',
        half: true,
        rule: 'Future expiry',
      },
      {
        name: 'cvv',
        label: 'CVC',
        auto: 'cc-csc',
        pattern: '123',
        maxLength: 3,
        half: true,
        placeholder: '123',
        rule: 'Test CVC 123',
      },
      {
        name: 'ssn',
        label: 'Test SSN',
        pattern: '000-00-0000',
        placeholder: '000-00-0000',
        rule: 'Sandbox SSN',
      },
      {
        name: 'ssnLast4',
        label: 'SSN last 4',
        pattern: '0000',
        maxLength: 4,
        placeholder: '0000',
        rule: 'Last 4 match',
      },
    ],
  },
  {
    slug: 'uploads',
    name: 'File uploads',
    icon: Paperclip,
    title: 'File uploads',
    desc: 'Verify a generated image and a sample document locally.',
    tip: 'In Fablefill, open Test options and enable “Attach sample files” before filling. This site setting also applies to keyboard fills.',
    inputs: [
      fullName,
      {
        name: 'avatar',
        label: 'Profile photo',
        type: 'file',
        accept: 'image/png,image/jpeg',
        hint: 'PNG or JPEG · square, 256–1024 px · up to 1 MB',
        rule: 'Square image under 1 MB',
      },
      {
        name: 'resume',
        label: 'Résumé',
        type: 'file',
        accept: '.pdf',
        hint: 'PDF · up to 2 MB',
        rule: 'PDF header and size',
      },
    ],
  },
  {
    slug: 'onboarding',
    name: 'Multi-step form',
    icon: Layers,
    title: 'Multi-step onboarding',
    desc: 'Keep one person across three pages.',
    inputs: steps[0],
    tip: 'Fill each step in the same tab. The last step checks the name and email against the first.',
  },
  {
    slug: 'constraints',
    name: 'Edge cases',
    icon: FlaskConical,
    title: 'Edge cases',
    desc: 'Exercise manual mappings and protected inputs.',
    tip: 'In the field list, set “Reference token” to UUID and click Fill. Enter 123456 yourself and check the box to finish.',
    inputs: [
      { ...email, initial: 'existing@example.com', rule: 'Existing value preserved' },
      {
        name: 'ref',
        label: 'Reference token',
        pattern: '[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}',
        placeholder: 'Use a custom mapping',
        rule: 'UUID format',
        error: 'Choose UUID in the extension field list.',
      },
      {
        name: 'units',
        label: 'Quantity',
        type: 'number',
        min: '12',
        max: '48',
        step: '6',
        hint: '12–48 in multiples of six.',
        rule: 'Quantity in range',
      },
      {
        name: 'otp',
        label: 'One-time code',
        auto: 'one-time-code',
        pattern: '123456',
        placeholder: 'Enter 123456 manually',
        rule: 'Manual code',
      },
      { name: 'consent', label: 'I agree to this local test', type: 'checkbox', rule: 'Manual consent' },
    ],
  },
  {
    slug: 'custom',
    name: 'Custom fields',
    icon: Braces,
    title: 'Workspace invitation',
    desc: 'Reuse a tenant ID and generate a matching invitation code for each person.',
    tip: 'Open the Tenant ID dropdown in Fablefill. Choose New type and save tenant-042 as a fixed value. For Invitation code, save the pattern QA-######. Select that same type for Confirm invitation code, then fill the form.',
    inputs: [
      {
        name: 'tenantId',
        label: 'Tenant ID',
        pattern: 'tenant-042',
        placeholder: 'tenant-042',
        rule: 'Fixed tenant ID',
        error: 'Use tenant-042 for this workspace.',
      },
      email,
      {
        name: 'invitation',
        label: 'Invitation code',
        pattern: 'QA-[0-9]{6}',
        placeholder: 'QA-123456',
        rule: 'QA- and six digits',
        error: 'Use QA- followed by six digits.',
      },
      {
        name: 'confirmInvitation',
        label: 'Confirm invitation code',
        placeholder: 'Repeat the code',
        rule: 'Invitation codes match',
      },
    ],
  },
]
