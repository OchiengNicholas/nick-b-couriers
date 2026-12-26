import "server-only";
import pg from "pg";

// Keep DATE columns as "YYYY-MM-DD" so a travel date never shifts with the time zone.
pg.types.setTypeParser(1082, (value) => value);

const globalForDb = globalThis as unknown as { pool?: pg.Pool };

export function db(): pg.Pool {
  if (!globalForDb.pool) {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
    globalForDb.pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
  }
  return globalForDb.pool;
}

export async function transaction<T>(work: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await db().connect();
  try {
    await client.query("begin");
    const result = await work(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}
