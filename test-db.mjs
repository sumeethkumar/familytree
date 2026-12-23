import 'dotenv/config';
import postgres from 'postgres';

const sql = postgres(process.env.DATABASE_URL);

try {
  const database = await sql`SELECT current_database()`;
  console.log('Database:', database);

  const result = await sql`
    SELECT COUNT(*)::int AS count FROM people
  `;
  console.log('People count:', result);

} catch (e) {
  console.error('ERROR CODE:', e.code);
  console.error('MESSAGE:', e.message);
  console.error('DETAIL:', e.detail);
  console.error('SCHEMA:', e.schema);
  console.error('TABLE:', e.table);
  console.error('STACK:', e.stack);

} finally {
  await sql.end();
}