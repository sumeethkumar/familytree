import { describe, expect, it } from 'vitest'
import { computeLayout } from './layout'
import type { Person } from './types'

function person(id: number, overrides: Partial<Person> = {}): Person {
  return {
    id, kind: 'member', firstName: `Person ${id}`, lastName: null,
    nameUnknown: false, gender: 'unknown', maidenName: null, nickname: null,
    occupation: null, birthDate: null, deathDate: null, deceased: false,
    photoKey: null, notes: null, parentId: null, parentSpouseId: null,
    spouseOfId: null, isHead: false, singleParent: false, adopted: false,
    sortOrder: 0, ...overrides,
  }
}

describe('computeLayout spouse-specific child connectors', () => {
  it('branches each wife’s children from her own marriage connection', () => {
    const husband = person(1)
    const firstWife = person(2, { kind: 'spouse', spouseOfId: 1, gender: 'female', sortOrder: 0 })
    const secondWife = person(3, { kind: 'spouse', spouseOfId: 1, gender: 'female', sortOrder: 1 })
    const firstWifeChild = person(4, { parentId: 1, parentSpouseId: 2 })
    const secondWifeChild = person(5, { parentId: 1, parentSpouseId: 3 })

    const layout = computeLayout([husband, firstWife, secondWife, firstWifeChild, secondWifeChild])
    const firstLink = layout.links.find((link) => link.childId === 4)!
    const secondLink = layout.links.find((link) => link.childId === 5)!

    expect(firstLink.from.y).toBe(layout.nodes.get(1)!.y + 6)
    expect(secondLink.from.y).toBeLessThan(layout.nodes.get(1)!.y)
    expect(secondLink.from.x).toBe((layout.nodes.get(1)!.x + layout.nodes.get(3)!.x) / 2)
    expect(secondLink.from.y).not.toBe(firstLink.from.y)
  })
})
