import dotenv from 'dotenv'
dotenv.config({ override: true })

import postgres from 'postgres'
import { drizzle } from 'drizzle-orm/postgres-js'
import { sql } from 'drizzle-orm'

const client = postgres({
  host: '127.0.0.1',
  port: 5432,
  database: 'familytree',
  username: 'postgres',
  password: 'steve44',
  max: 1,
  prepare: false,
})

try {
  console.log('\nTEST 1: Direct PostgreSQL connection')

  const direct = await client`
    SELECT current_user, current_database()
  `
  console.log(direct)

  console.log('\nTEST 2: Drizzle using the same client')

  const db = drizzle(client)

  const result = await db.execute(
    sql`SELECT current_user, current_database()`
  )

  console.log(result)

} catch (error) {
  console.error('\nFAILED:', error)
} finally {
  await client.end()
}