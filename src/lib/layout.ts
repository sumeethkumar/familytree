import type { Person } from './types'

/** Horizontal room for one circle plus its label. */
export const SLOT = 150
export const SIBLING_GAP = 34
export const ROOT_GAP = 120
export const ROW = 240
/** World y of the ground ancestors (inside the soil band). */
export const GROUND_Y = 0
export const NODE = 84

export interface PlacedNode {
  person: Person
  x: number
  y: number
  depth: number
}

export interface RootLink {
  id: string
  childId: number
  parentId: number
  from: { x: number; y: number }
  to: { x: number; y: number }
  depth: number
  style: 'blood' | 'adopted' | 'single'
}

export interface Marriage {
  id: string
  a: { x: number; y: number }
  b: { x: number; y: number }
  /** 0 for the first spouse (straight line), >0 arcs above for later spouses. */
  index: number
  memberId: number
  spouseId: number
}

export interface TreeLayout {
  nodes: Map<number, PlacedNode>
  links: RootLink[]
  marriages: Marriage[]
  bounds: { minX: number; maxX: number; minY: number; maxY: number }
  /** For each id, the chain of blood-line ids up to its ground ancestor (self first). */
  lineage: (id: number) => number[]
}

function compareSiblings(a: Person, b: Person) {
  if (a.birthDate && b.birthDate && a.birthDate !== b.birthDate) {
    return a.birthDate < b.birthDate ? -1 : 1
  }
  return a.sortOrder - b.sortOrder || a.id - b.id
}

export function computeLayout(people: Person[]): TreeLayout {
  const byId = new Map(people.map((p) => [p.id, p]))
  const spousesOf = new Map<number, Person[]>()
  const childrenOf = new Map<number, Person[]>()
  for (const p of people) {
    if (p.kind === 'spouse' && p.spouseOfId && byId.has(p.spouseOfId)) {
      const list = spousesOf.get(p.spouseOfId) ?? []
      list.push(p)
      spousesOf.set(p.spouseOfId, list)
    } else if (p.kind !== 'spouse' && p.parentId && byId.has(p.parentId)) {
      const list = childrenOf.get(p.parentId) ?? []
      list.push(p)
      childrenOf.set(p.parentId, list)
    }
  }
  for (const list of spousesOf.values()) list.sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
  for (const [pid, list] of childrenOf) {
    const spouseIndex = new Map((spousesOf.get(pid) ?? []).map((s, i) => [s.id, i]))
    list.sort((a, b) => {
      const sa = a.parentSpouseId != null ? (spouseIndex.get(a.parentSpouseId) ?? 99) : -1
      const sb = b.parentSpouseId != null ? (spouseIndex.get(b.parentSpouseId) ?? 99) : -1
      return sa - sb || compareSiblings(a, b)
    })
  }

  const width = new Map<number, number>()
  const unitWidth = (id: number) => SLOT * (1 + (spousesOf.get(id)?.length ?? 0))
  const measure = (id: number): number => {
    const kids = childrenOf.get(id) ?? []
    const kidsW = kids.reduce((s, k) => s + measure(k.id), 0) + SIBLING_GAP * Math.max(0, kids.length - 1)
    const w = Math.max(unitWidth(id), kidsW)
    width.set(id, w)
    return w
  }

  const nodes = new Map<number, PlacedNode>()
  const links: RootLink[] = []
  const marriages: Marriage[] = []

  const place = (id: number, left: number, depth: number) => {
    const person = byId.get(id)!
    const w = width.get(id)!
    const y = GROUND_Y + depth * ROW
    const spouses = spousesOf.get(id) ?? []
    const uW = unitWidth(id)
    const unitLeft = left + (w - uW) / 2
    const x = unitLeft + SLOT / 2
    nodes.set(id, { person, x, y, depth })
    spouses.forEach((s, i) => {
      const sx = unitLeft + SLOT * (i + 1.5)
      nodes.set(s.id, { person: s, x: sx, y, depth })
      marriages.push({ id: `m${id}-${s.id}`, a: { x, y }, b: { x: sx, y }, index: i, memberId: id, spouseId: s.id })
    })

    const kids = childrenOf.get(id) ?? []
    const kidsW = kids.reduce((s, k) => s + width.get(k.id)!, 0) + SIBLING_GAP * Math.max(0, kids.length - 1)
    let cursor = left + (w - kidsW) / 2
    for (const k of kids) {
      place(k.id, cursor, depth + 1)
      cursor += width.get(k.id)! + SIBLING_GAP
      const child = nodes.get(k.id)!
      const spouseNode = k.parentSpouseId != null ? nodes.get(k.parentSpouseId) : undefined
      const spouseIndex = spouseNode && spouseNode.person.spouseOfId === id
        ? spouses.findIndex((spouse) => spouse.id === k.parentSpouseId)
        : -1
      const hasMarriageLink = spouseIndex >= 0 && spouseNode != null
      // First marriage: children branch from the heart between the couple.
      // Later marriages: the midpoint falls on an earlier spouse's node, so
      // children branch directly from their own parent's node instead.
      const fromX = !hasMarriageLink
        ? x
        : spouseIndex === 0
          ? (x + spouseNode.x) / 2
          : spouseNode.x
      const fromY = hasMarriageLink && spouseIndex === 0 ? y + 6 : y + NODE / 2
      links.push({
        id: `l${id}-${k.id}`,
        parentId: id,
        childId: k.id,
        from: { x: fromX, y: fromY },
        to: { x: child.x, y: child.y - NODE / 2 },
        depth,
        style: k.adopted ? 'adopted' : person.singleParent ? 'single' : 'blood',
      })
    }
  }

  const roots = people.filter(
    (p) => p.kind !== 'spouse' && (p.parentId == null || !byId.has(p.parentId)),
  )
  roots.sort((a, b) => (a.kind === 'ancestor' ? 0 : 1) - (b.kind === 'ancestor' ? 0 : 1) || a.id - b.id)
  let cursor = 0
  for (const r of roots) {
    const w = measure(r.id)
    place(r.id, cursor, r.kind === 'ancestor' ? 0 : 1)
    cursor += w + ROOT_GAP
  }

  let minX = Infinity
  let maxX = -Infinity
  let maxY = GROUND_Y
  for (const n of nodes.values()) {
    minX = Math.min(minX, n.x)
    maxX = Math.max(maxX, n.x)
    maxY = Math.max(maxY, n.y)
  }
  if (!Number.isFinite(minX)) {
    minX = 0
    maxX = 0
  }

  const lineage = (id: number) => {
    const chain: number[] = []
    let p = byId.get(id)
    if (p?.kind === 'spouse') {
      chain.push(p.id)
      p = p.spouseOfId ? byId.get(p.spouseOfId) : undefined
    }
    const seen = new Set<number>()
    while (p && !seen.has(p.id)) {
      seen.add(p.id)
      chain.push(p.id)
      p = p.parentId ? byId.get(p.parentId) : undefined
    }
    return chain
  }

  return { nodes, links, marriages, bounds: { minX, maxX, minY: GROUND_Y, maxY }, lineage }
}
