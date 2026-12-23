import 'dotenv/config'
import postgres from 'postgres'
import { drizzle } from 'drizzle-orm/postgres-js'

const connectionString =
  process.env.NILEDB_POSTGRES_URL ?? process.env.NILEDB_URL ?? process.env.DATABASE_URL

if (!connectionString) {
  throw new Error(
    'No database URL found. Set NILEDB_POSTGRES_URL (or DATABASE_URL) in your environment.'
  )
}

// Nile's Vercel integration provides a URL without credentials and supplies them
// separately. Without them, postgres.js falls back to the OS user ("vercel-functions").
const user = process.env.NILEDB_USER
const password = process.env.NILEDB_PASSWORD

const client = postgres(connectionString, {
  ...(user ? { username: user } : {}),
  ...(password ? { password } : {}),
  max: 10,
  prepare: false,
  // Nile only accepts TLS connections.
  ssl: 'require',
})

// Drizzle ORM v1 requires the client to be passed as an object.
export const db = drizzle({ client })
