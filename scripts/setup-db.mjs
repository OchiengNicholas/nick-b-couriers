// Creates the tables, then loads the towns and sample timetable if there are none yet.
// Safe to run again: it never overwrites fares or times that are already there.
import { readFile } from "node:fs/promises";
import pg from "pg";
import { durationMin, sampleDepartures, slugify, towns } from "../db/towns.mjs";
import { databaseUrl } from "../lib/database-url.mjs";

const url = databaseUrl();
if (!url) {
  if (process.env.VERCEL) {
    // Let the site deploy. It explains what is missing, and the next deploy sets the tables up.
    console.warn("No database is connected yet, so no tables were created. Connect one in Vercel, then redeploy.");
    process.exit(0);
  }
  console.error("DATABASE_URL is not set. Copy .env.example to .env and add your Postgres connection string.");
  process.exit(1);
}
if (!/^postgres(ql)?:\/\/\S+$/.test(url)) {
  console.error("DATABASE_URL is not a Postgres address. It must start with postgresql:// and have no quotes or spaces.");
  process.exit(1);
}

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  await client.query("begin");
  await client.query("select pg_advisory_xact_lock(726354)"); // one setup at a time
  await client.query(await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"));
  const { rows } = await client.query("select count(*)::int as n from towns");
  if (rows[0].n === 0) {
    for (const [name, county, lat, lng, km] of towns) {
      const town = await client.query(
        `insert into towns (slug, name, county, lat, lng, road_km, duration_min)
         values ($1, $2, $3, $4, $5, $6, $7) returning id`,
        [slugify(name), name, county, lat, lng, km, durationMin(km)],
      );
      for (const d of sampleDepartures(km)) {
        await client.query(
          "insert into schedules (town_id, depart_time, bus_class, fare_kes) values ($1, $2, $3, $4)",
          [town.rows[0].id, d.time, d.busClass, d.fare],
        );
      }
    }
    console.log(`Database ready: added ${towns.length} towns and their sample departures.`);
  } else {
    console.log("Database ready: existing towns and timetable kept.");
  }
  await client.query("commit");
} catch (error) {
  await client.query("rollback");
  throw error;
} finally {
  await client.end();
}
