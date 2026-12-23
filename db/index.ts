
import 'dotenv/config'
import postgres from 'postgres'
import { drizzle } from 'drizzle-orm/postgres-js'

const connectionString = process.env.DATABASE_URL

if (!connectionString) {
  throw new Error(
    'DATABASE_URL is not set. Copy .env.example to .env and configure your local PostgreSQL connection.'
  )
}

const client = postgres(connectionString, {
  max: 10,
  prepare: false,
})

// Drizzle ORM v1 requires the client to be passed as an object.
export const db = drizzle({ client })
