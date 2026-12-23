import { NodePgDatabase, drizzle } from "drizzle-orm/node-postgres";
import pkg from "pg";
const { Client } = pkg;
import { sql } from "drizzle-orm";

export const client = new Client({
  connectionString: process.env.NILEDB_URL,
});

await client.connect();

// check the connection
const res = await client.query("SELECT $1::text as message", [
  "Client connected to Nile",
]);
console.log(res.rows[0].message);

export const db = drizzle(client, { logger: true });
