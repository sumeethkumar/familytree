import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core'

/**
 * One row per circle in the tree.
 *
 * - `kind = 'ancestor'`: black "?" circle sitting in the ground (unknown ancestry).
 * - `kind = 'member'`: a blood-line person. `parentId` points at the parent member
 *   (or ground ancestor); `parentSpouseId` optionally picks which spouse is the other parent.
 * - `kind = 'spouse'`: a partner drawn beside `spouseOfId` in the same row.
 */
export const people = pgTable('people', {
  id: serial().primaryKey(),
  kind: text().notNull().default('member'),
  firstName: text('first_name').notNull().default(''),
  lastName: text('last_name'),
  nameUnknown: boolean('name_unknown').notNull().default(false),
  gender: text().notNull().default('unknown'),
  maidenName: text('maiden_name'),
  nickname: text(),
  occupation: text(),
  birthDate: text('birth_date'),
  deathDate: text('death_date'),
  deceased: boolean().notNull().default(false),
  photoKey: text('photo_key'),
  notes: text(),
  parentId: integer('parent_id'),
  parentSpouseId: integer('parent_spouse_id'),
  spouseOfId: integer('spouse_of_id'),
  isHead: boolean('is_head').notNull().default(false),
  singleParent: boolean('single_parent').notNull().default(false),
  adopted: boolean().notNull().default(false),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow(),
})

export type PersonRow = typeof people.$inferSelect
