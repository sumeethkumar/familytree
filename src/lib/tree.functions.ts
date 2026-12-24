import { createServerFn } from '@tanstack/react-start'
import { deleteCookie, getCookie, setCookie } from '@tanstack/react-start/server'
import { asc, inArray, eq, sql } from 'drizzle-orm'
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import { put } from '@vercel/blob'
import { z } from 'zod'
import { db } from '../../db/index.js'
import { people, type PersonRow } from '../../db/schema.js'
import { naikFamily } from './seed'
import type { Person } from './types'

const COOKIE = 'ft_edit'

function editToken() {
  const pass = process.env.EDIT_PASSCODE
  if (!pass) return null
  return createHmac('sha256', pass).update('family-roots-edit-v1').digest('hex')
}

function isEditor() {
  const expected = editToken()
  const got = getCookie(COOKIE)
  if (!expected || !got || got.length !== expected.length) return false
  return timingSafeEqual(Buffer.from(got), Buffer.from(expected))
}

function requireEditor() {
  if (!isEditor()) throw new Error('Edit mode is locked. Unlock it with the family passcode.')
}

function toPerson(r: PersonRow): Person {
  const rest: Partial<PersonRow> = { ...r }
  delete rest.createdAt
  return rest as Person
}

async function seedIfEmpty() {
  let count: number
  try {
    ;[{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(people)
  } catch (error) {
    const cause = (error as { cause?: unknown }).cause
    const reason = cause instanceof Error ? cause.message : String(cause ?? error)
    console.error('Database query failed:', cause ?? error)
    throw new Error(`Database error: ${reason}`)
  }
  if (count > 0) return
  const ids = new Map<string, number>()
  for (const s of naikFamily) {
    const { ref, parent, parentSpouse, spouseOf, ...fields } = s
    const [row] = await db
      .insert(people)
      .values({
        ...fields,
        kind: fields.kind ?? 'member',
        firstName: fields.firstName ?? '',
        parentId: parent ? ids.get(parent) : null,
        parentSpouseId: parentSpouse ? ids.get(parentSpouse) : null,
        spouseOfId: spouseOf ? ids.get(spouseOf) : null,
      })
      .returning({ id: people.id })
    ids.set(ref, row.id)
  }
}

export const getTree = createServerFn({ method: 'GET' }).handler(async () => {
  await seedIfEmpty()
  const rows = await db.select().from(people).orderBy(asc(people.sortOrder), asc(people.id))
  return {
    people: rows.map(toPerson),
    canEdit: isEditor(),
    editConfigured: Boolean(process.env.EDIT_PASSCODE),
  }
})

export const unlockEdit = createServerFn({ method: 'POST' })
  .validator(z.object({ passcode: z.string().min(1).max(200) }))
  .handler(async ({ data }) => {
    const pass = process.env.EDIT_PASSCODE
    if (!pass) throw new Error('No edit passcode has been set for this family tree yet.')
    const a = createHmac('sha256', pass).update(data.passcode).digest()
    const b = createHmac('sha256', pass).update(pass).digest()
    if (!timingSafeEqual(a, b)) throw new Error('That passcode is not correct.')
    setCookie(COOKIE, editToken()!, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 12,
    })
    return { ok: true }
  })

export const lockEdit = createServerFn({ method: 'POST' }).handler(async () => {
  deleteCookie(COOKIE, { path: '/' })
  return { ok: true }
})

const optText = z
  .string()
  .trim()
  .max(200)
  .nullish()
  .transform((v) => (v ? v : null))
const optDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .nullish()
  .or(z.literal(''))
  .transform((v) => (v ? v : null))

const newChild = z.object({
  firstName: z.string().trim().min(1).max(120),
  gender: z.enum(['male', 'female', 'unknown']),
  parentSpouseId: z.number().int().nullish(),
})

const personInput = z.object({
  id: z.number().int().optional(),
  kind: z.enum(['ancestor', 'member', 'spouse']).optional(),
  parentId: z.number().int().nullish(),
  insertParentForId: z.number().int().optional(),
  parentSpouseId: z.number().int().nullish(),
  spouseOfId: z.number().int().nullish(),
  firstName: z.string().trim().max(120),
  lastName: optText,
  nameUnknown: z.boolean().default(false),
  gender: z.enum(['male', 'female', 'unknown']).default('unknown'),
  maidenName: optText,
  nickname: optText,
  occupation: optText,
  birthDate: optDate,
  deathDate: optDate,
  deceased: z.boolean().default(false),
  notes: z.string().trim().max(2000).nullish().transform((v) => (v ? v : null)),
  isHead: z.boolean().default(false),
  singleParent: z.boolean().default(false),
  adopted: z.boolean().default(false),
  /** data: URL of a resized photo, `null` to remove, undefined to keep. */
  photo: z.string().max(3_000_000).nullish(),
  newSpouses: z.array(z.object({ firstName: z.string().trim().min(1).max(120), gender: z.enum(['male', 'female', 'unknown']) })).max(10).default([]),
  newChildren: z.array(newChild).max(30).default([]),
})

async function storePhoto(dataUrl: string) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(dataUrl)
  if (!m) throw new Error('Photo must be a JPEG, PNG or WebP image.')
  const bytes = Buffer.from(m[2], 'base64')
  if (bytes.byteLength > 2_000_000) throw new Error('Photo is too large.')
  const key = `${randomUUID()}.${m[1].split('/')[1]}`
  await put(`photos/${key}`, bytes, {
    access: 'private',
    contentType: m[1],
    addRandomSuffix: false,
    allowOverwrite: false,
  })
  return key
}

export const savePerson = createServerFn({ method: 'POST' })
  .validator(personInput)
  .handler(async ({ data }) => {
    requireEditor()
    const { id, newSpouses, newChildren, photo, kind, parentId, insertParentForId, parentSpouseId, spouseOfId, ...fields } = data
    const resolvedKind = kind ?? 'member'
    if (resolvedKind !== 'ancestor' && !fields.nameUnknown && !fields.firstName) {
      throw new Error('First name is required.')
    }
    if (fields.gender !== 'female') fields.maidenName = null
    if (fields.gender !== 'male') fields.nickname = null
    if (!fields.deceased) fields.deathDate = null

    let photoKey: string | null | undefined
    if (photo === null) photoKey = null
    else if (photo) photoKey = await storePhoto(photo)

    let personId: number
    if (insertParentForId != null) {
      if (id || kind === 'spouse' || kind === 'ancestor') {
        throw new Error('A parent must be added as a known family member.')
      }
      const [child] = await db.select().from(people).where(eq(people.id, insertParentForId))
      if (!child || child.kind === 'spouse') throw new Error('The selected child node is no longer available.')
      const [created] = await db
        .insert(people)
        .values({
          ...fields,
          kind: 'member',
          parentId: child.parentId,
          parentSpouseId: child.parentId ? child.parentSpouseId : null,
          spouseOfId: null,
          photoKey: photoKey ?? null,
          sortOrder: Date.now() % 1_000_000_000,
        })
        .returning({ id: people.id })
      personId = created.id
      // Insert the new person between the selected node and its existing parent.
      // The previous ancestor/parent remains connected above the new person.
      await db
        .update(people)
        .set({ parentId: personId, parentSpouseId: null })
        .where(eq(people.id, child.id))
    } else if (id) {
      const existing = await db.select().from(people).where(eq(people.id, id))
      if (!existing[0]) throw new Error('That person no longer exists.')
      await db
        .update(people)
        .set({ ...fields, parentSpouseId: parentSpouseId ?? null, ...(photoKey !== undefined ? { photoKey } : {}) })
        .where(eq(people.id, id))
      personId = id
    } else {
      const [row] = await db
        .insert(people)
        .values({
          ...fields,
          kind: resolvedKind,
          parentId: parentId ?? null,
          parentSpouseId: parentSpouseId ?? null,
          spouseOfId: spouseOfId ?? null,
          photoKey: photoKey ?? null,
          sortOrder: Date.now() % 1_000_000_000,
        })
        .returning({ id: people.id })
      personId = row.id
    }

    // Exactly one head badge per family unit (a blood-line person and their
    // spouse nodes). Siblings are separate family units and may each be heads.
    if (fields.isHead) {
      const [current] = await db.select().from(people).where(eq(people.id, personId))
      const familyAnchorId = current.kind === 'spouse' && current.spouseOfId ? current.spouseOfId : current.id
      await db.update(people).set({ isHead: false }).where(
        sql`${people.id} = ${familyAnchorId} OR ${people.spouseOfId} = ${familyAnchorId}`,
      )
      await db.update(people).set({ isHead: true }).where(eq(people.id, personId))
    }

    // Spouses and children always attach to the blood-line member.
    const [self] = await db.select().from(people).where(eq(people.id, personId))
    const anchorId = self.kind === 'spouse' && self.spouseOfId ? self.spouseOfId : personId
    const defaultSpouse = self.kind === 'spouse' ? self.id : null

    if (newSpouses.length && self.kind !== 'ancestor') {
      await db.insert(people).values(
        newSpouses.map((s, i) => ({ kind: 'spouse', spouseOfId: anchorId, firstName: s.firstName, gender: s.gender, sortOrder: Date.now() % 1_000_000_000 + i })),
      )
    }
    if (newChildren.length) {
      await db.insert(people).values(
        newChildren.map((c, i) => ({
          kind: 'member',
          parentId: anchorId,
          parentSpouseId: c.parentSpouseId ?? defaultSpouse,
          firstName: c.firstName,
          gender: c.gender,
          sortOrder: (Date.now() % 1_000_000_000) + i,
        })),
      )
    }
    return { id: personId }
  })

export const deletePerson = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.number().int() }))
  .handler(async ({ data }) => {
    requireEditor()
    const all = await db.select({ id: people.id, parentId: people.parentId, spouseOfId: people.spouseOfId, kind: people.kind }).from(people)
    const doomed = new Set<number>([data.id])
    let grew = true
    while (grew) {
      grew = false
      for (const p of all) {
        if (doomed.has(p.id)) continue
        if ((p.parentId && doomed.has(p.parentId)) || (p.spouseOfId && doomed.has(p.spouseOfId))) {
          doomed.add(p.id)
          grew = true
        }
      }
    }
    // Children who named a deleted spouse as their other parent keep their place.
    await db.update(people).set({ parentSpouseId: null }).where(inArray(people.parentSpouseId, [...doomed]))
    await db.delete(people).where(inArray(people.id, [...doomed]))
    return { removed: doomed.size }
  })

/**
 * Removes exactly one node. Its children are re-attached to its own parent so
 * the line of descent stays connected. Spouse nodes that only exist as partners
 * of the removed person are removed with them, because they cannot stand alone.
 */
export const removeSinglePerson = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.number().int() }))
  .handler(async ({ data }) => {
    requireEditor()
    return db.transaction(async (tx) => {
      const [target] = await tx.select().from(people).where(eq(people.id, data.id))
      if (!target) throw new Error('That person no longer exists.')

      if (target.kind === 'spouse') {
        await tx.update(people).set({ parentSpouseId: null }).where(eq(people.parentSpouseId, target.id))
        await tx.delete(people).where(eq(people.id, target.id))
        return { removed: 1, reconnected: 0 }
      }

      const children = await tx.select({ id: people.id }).from(people).where(eq(people.parentId, target.id))
      await tx
        .update(people)
        .set({
          parentId: target.parentId,
          parentSpouseId: target.parentId ? target.parentSpouseId : null,
        })
        .where(eq(people.parentId, target.id))

      const partners = await tx.select({ id: people.id }).from(people).where(eq(people.spouseOfId, target.id))
      const removedIds = [target.id, ...partners.map((p) => p.id)]
      await tx.update(people).set({ parentSpouseId: null }).where(inArray(people.parentSpouseId, removedIds))
      await tx.delete(people).where(inArray(people.id, removedIds))
      return { removed: removedIds.length, reconnected: children.length }
    })
  })

export const reorderChild = createServerFn({ method: 'POST' })
  .validator(z.object({ id: z.number().int(), direction: z.enum(['left', 'right']) }))
  .handler(async ({ data }) => {
    requireEditor()
    const [me] = await db.select().from(people).where(eq(people.id, data.id))
    if (!me) return { ok: false }
    const siblings = await db
      .select()
      .from(people)
      .where(me.kind === 'spouse' && me.spouseOfId ? eq(people.spouseOfId, me.spouseOfId) : eq(people.parentId, me.parentId ?? -1))
      .orderBy(asc(people.sortOrder), asc(people.id))
    const list = siblings.filter((s) => s.kind === me.kind)
    const i = list.findIndex((s) => s.id === me.id)
    const j = data.direction === 'left' ? i - 1 : i + 1
    if (j < 0 || j >= list.length) return { ok: false }
    ;[list[i], list[j]] = [list[j], list[i]]
    for (let k = 0; k < list.length; k++) {
      await db.update(people).set({ sortOrder: k }).where(eq(people.id, list[k].id))
    }
    return { ok: true }
  })
