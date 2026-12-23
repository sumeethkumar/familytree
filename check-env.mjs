import dotenv from 'dotenv'
import { resolve } from 'node:path'

const envPath = resolve(process.cwd(), '.env')
const result = dotenv.config({ path: envPath, override: true })

console.log('ENV file:', envPath)
console.log('ENV loading error:', result.error?.message ?? 'None')

const connectionString = process.env.DATABASE_URL

if (!connectionString) {
  console.error('DATABASE_URL was not loaded!')
  process.exit(1)
}

try {
  const url = new URL(connectionString)

  console.log('Database username:', url.username)
  console.log('Database host:', url.hostname)
  console.log('Database port:', url.port)
  console.log('Database name:', url.pathname)
  console.log('Password present:', Boolean(url.password))
} catch (error) {
  console.error('Invalid DATABASE_URL:', error.message)
}