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

const client = postgres(connectionString, {
  max: 10,
  prepare: false,
  // Nile only accepts TLS connections.
  ssl: 'require',
})

// Drizzle ORM v1 requires the client to be passed as an object.
export const db = drizzle({ client })
