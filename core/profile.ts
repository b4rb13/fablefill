import { faker } from '@faker-js/faker/locale/en_US'
import { iso, places, type Person, type Preferences } from './model'

const jobs = [
  ['Technology', 'Software Engineer', 128000],
  ['Education', 'Teacher', 68000],
  ['Healthcare', 'Registered Nurse', 94000],
  ['Finance', 'Accountant', 88000],
  ['Design', 'Product Designer', 106000],
] as const
export function newEmail(username: string, domain: string) {
  return username.slice(0, 26) + '.' + crypto.randomUUID().slice(0, 6) + '@' + domain
}
export function makePerson(prefs: Preferences): Person {
  const [city, state, stateName, zip, area] =
    places.find((p) => p[1] === prefs.state) ?? faker.helpers.arrayElement(places)
  const gender = prefs.gender || faker.helpers.arrayElement(['Female', 'Male'])
  const sex = gender === 'Female' ? 'female' : 'male'
  const first = faker.person.firstName(sex),
    last = faker.person.lastName(),
    middle = faker.person.firstName(sex)
  const name = first + ' ' + last
  const username =
    ('' + first + last)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[^a-z]/g, '')
      .slice(0, 13) + faker.string.numeric(4)
  const date = new Date()
  if (prefs.age.startsWith('Turns')) {
    const month = date.getMonth()
    date.setFullYear(date.getFullYear() - Number(prefs.age.slice(-2)))
    // A leap-day boundary has no exact counterpart in a non-leap birth year.
    if (date.getMonth() !== month) date.setDate(0)
  } else {
    const [min, max] = prefs.age.split('–').map(Number)
    date.setDate(1)
    const age = faker.number.int({ min, max })
    date.setFullYear(
      date.getFullYear() - age,
      faker.number.int({ min: 0, max: 11 }),
      faker.number.int({ min: 1, max: 28 }),
    )
    if (iso(date).slice(5) > iso(new Date()).slice(5)) date.setFullYear(date.getFullYear() - 1)
  }
  const [industry, title, salary] = faker.helpers.arrayElement(jobs)
  return {
    id: crypto.randomUUID(),
    first,
    middle,
    last,
    name,
    gender,
    birth: iso(date),
    username,
    email: newEmail(username, prefs.domain),
    phone: area + '55501' + faker.string.numeric(2),
    password: 'Qa!7' + crypto.randomUUID().replaceAll('-', '').slice(0, 14),
    street: faker.number.int({ min: 20, max: 980 }) + ' Example Lane',
    unit: 'Apt ' + faker.number.int({ min: 1, max: 52 }),
    city,
    state,
    stateName,
    zip,
    industry,
    title,
    salary,
    company: faker.company.name(),
    employment: 'Employed',
    url: 'https://' + username + '.example.com',
    bio:
      'I work as a ' +
      title.toLowerCase() +
      ' in ' +
      city +
      '. Outside of work, I enjoy hiking, reading and discovering local cafés.',
    uuid: crypto.randomUUID(),
    ip: '192.0.2.' + faker.number.int({ min: 1, max: 254 }),
  }
}
