import type { Person } from './types'

type SeedPerson = Partial<Omit<Person, 'id' | 'parentId' | 'parentSpouseId' | 'spouseOfId'>> & {
  ref: string
  parent?: string
  parentSpouse?: string
  spouseOf?: string
}

/** The Naik family, inserted the first time the tree is opened. */
export const naikFamily: SeedPerson[] = [
  { ref: 'root', kind: 'ancestor' },
  { ref: 'koraga', parent: 'root', firstName: 'Koraga', lastName: 'Naik', gender: 'male', deceased: true },
  { ref: 'yellu', parent: 'koraga', firstName: 'Yellu', lastName: 'Naik', gender: 'male', deceased: true },
  { ref: 'yw1', kind: 'spouse', spouseOf: 'yellu', firstName: 'First wife', nameUnknown: true, gender: 'female', deceased: true, sortOrder: 0 },
  { ref: 'yw2', kind: 'spouse', spouseOf: 'yellu', firstName: 'Second wife', nameUnknown: true, gender: 'female', deceased: true, sortOrder: 1 },
  {
    ref: 'manjunath', parent: 'yellu', parentSpouse: 'yw1', firstName: 'Manjunath', lastName: 'Naik', gender: 'male',
    occupation: 'Astrologer', birthDate: '1931-05-09', deathDate: '2010-10-24', deceased: true,
  },
  {
    ref: 'akkaya', kind: 'spouse', spouseOf: 'manjunath', firstName: 'Akkaya', lastName: 'Bhai', gender: 'female',
    birthDate: '1938-06-01', deathDate: '2021-11-21', deceased: true,
  },
  { ref: 'seetharam', parent: 'manjunath', parentSpouse: 'akkaya', firstName: 'Seetharam', lastName: 'Naik', gender: 'male', occupation: 'AGM (Retd.), Indian Bank', isHead: true, sortOrder: 0 },
  { ref: 'vinaya', kind: 'spouse', spouseOf: 'seetharam', firstName: 'Vinaya', gender: 'female' },
  { ref: 'shravan', parent: 'seetharam', parentSpouse: 'vinaya', firstName: 'Shravan', lastName: 'Kumar', gender: 'male', sortOrder: 0 },
  { ref: 'sandesh', parent: 'seetharam', parentSpouse: 'vinaya', firstName: 'Sandesh', lastName: 'Kumar', gender: 'male', sortOrder: 1 },
  { ref: 'shantharam', parent: 'manjunath', parentSpouse: 'akkaya', firstName: 'Shantharam', lastName: 'Naik', gender: 'male', sortOrder: 1 },
  { ref: 'vijaya', kind: 'spouse', spouseOf: 'shantharam', firstName: 'Vijaya', lastName: 'Naik', maidenName: 'Shakunthala Naik', gender: 'female' },
  { ref: 'sh1', parent: 'shantharam', parentSpouse: 'vijaya', firstName: 'Elder son', nameUnknown: true, gender: 'male', sortOrder: 0 },
  { ref: 'sh2', parent: 'shantharam', parentSpouse: 'vijaya', firstName: 'Younger son', nameUnknown: true, gender: 'male', sortOrder: 1 },
  { ref: 'rajarama', parent: 'manjunath', parentSpouse: 'akkaya', firstName: 'Rajarama', lastName: 'Naik', gender: 'male', sortOrder: 2 },
  { ref: 'rakshith', parent: 'rajarama', firstName: 'Rakshith', gender: 'male', sortOrder: 0 },
  { ref: 'ramitha', parent: 'rajarama', firstName: 'Ramitha', gender: 'female', sortOrder: 1 },
  { ref: 'manorama', parent: 'manjunath', parentSpouse: 'akkaya', firstName: 'Manorama', maidenName: 'Naik', gender: 'female', sortOrder: 3 },
  { ref: 'prajwala', parent: 'manorama', firstName: 'Prajwala', gender: 'female', sortOrder: 0 },
  { ref: 'prahlad', parent: 'manorama', firstName: 'Prahlad', gender: 'male', sortOrder: 1 },
]
