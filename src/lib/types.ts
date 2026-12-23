export type Gender = 'male' | 'female' | 'unknown'
export type PersonKind = 'ancestor' | 'member' | 'spouse'

/** A circle in the tree, as sent to the browser. */
export interface Person {
  id: number
  kind: PersonKind
  firstName: string
  lastName: string | null
  nameUnknown: boolean
  gender: Gender
  maidenName: string | null
  nickname: string | null
  occupation: string | null
  birthDate: string | null
  deathDate: string | null
  deceased: boolean
  photoKey: string | null
  notes: string | null
  parentId: number | null
  parentSpouseId: number | null
  spouseOfId: number | null
  isHead: boolean
  singleParent: boolean
  adopted: boolean
  sortOrder: number
}

export function fullName(p: Pick<Person, 'firstName' | 'lastName' | 'nameUnknown' | 'kind'>) {
  if (p.kind === 'ancestor') return 'Unknown ancestor'
  if (p.nameUnknown) return 'Name unknown'
  return [p.firstName, p.lastName].filter(Boolean).join(' ')
}

export function photoUrl(key: string, width = 160) {
  return `/api/photo/${encodeURIComponent(key)}`
}

function parseDate(d: string | null) {
  if (!d) return null
  const t = new Date(`${d}T00:00:00`)
  return Number.isNaN(t.getTime()) ? null : t
}

export function yearsBetween(a: Date, b: Date) {
  let y = b.getFullYear() - a.getFullYear()
  const m = b.getMonth() - a.getMonth()
  if (m < 0 || (m === 0 && b.getDate() < a.getDate())) y--
  return y
}

export function formatDate(d: string | null) {
  const t = parseDate(d)
  if (!t) return null
  return t.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

/** "Age 54" for living people, "1931 – 2010 · aged 79" for deceased. */
export function lifeSummary(p: Person, now = new Date()) {
  const born = parseDate(p.birthDate)
  const died = parseDate(p.deathDate)
  if (p.deceased) {
    const range = `${formatDate(p.birthDate) ?? '?'} – ${formatDate(p.deathDate) ?? '?'}`
    const aged = born && died ? ` · aged ${yearsBetween(born, died)}` : ''
    return `${range}${aged}`
  }
  if (born) return `Age ${yearsBetween(born, now)} · born ${formatDate(p.birthDate)}`
  return null
}
