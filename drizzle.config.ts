import 'dotenv/config'
import { defineConfig } from 'drizzle-kit'

const url =
  process.env.NILEDB_POSTGRES_URL ?? process.env.NILEDB_URL ?? process.env.DATABASE_URL

if (!url) {
  throw new Error('Set NILEDB_POSTGRES_URL (or DATABASE_URL) in .env before running drizzle-kit.')
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './db/schema.ts',
  out: './drizzle',
  dbCredentials: { url },
})
