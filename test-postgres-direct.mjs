import postgres from 'postgres'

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
  console.log('Testing explicit PostgreSQL credentials...')

  const result = await client`
    SELECT current_user, current_database(), COUNT(*)::int AS people_count
    FROM people
  `

  console.log('SUCCESS:', result)
} catch (error) {
  console.error('ERROR CODE:', error.code)
  console.error('ERROR MESSAGE:', error.message)
  console.error('DETAIL:', error)
} finally {
  await client.end()
}