// Creates the tables, then loads the towns and sample timetable if there are none yet.
// Safe to run again: it never overwrites fares or times that are already there.
import { readFile } from "node:fs/promises";
import pg from "pg";
import { durationMin, sampleDepartures, slugify, towns } from "../db/towns.mjs";
import { databaseUrl } from "../lib/database-url.mjs";

// With --deploy, a database that is missing or out of reach does not stop the deploy. The site
// then says what is wrong, and the next deploy sets the tables up. Errors in the setup itself do stop it.
function stop(message) {
  console.error(`DATABASE NOT SET UP: ${message}`);
  process.exit(process.argv.includes("--deploy") ? 0 : 1);
}

const url = databaseUrl();
if (!url) stop("DATABASE_URL is not set. Add your Postgres connection string.");
if (!/^postgres(ql)?:\/\/\S+$/.test(url)) {
  stop("DATABASE_URL is not a Postgres address. It must start with postgresql:// and have no quotes or spaces.");
}

let client;
try {
  client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 15_000 });
  await client.connect();
} catch (error) {
  stop(`could not connect (${error.code ?? error.message}). Check that DATABASE_URL is the address of your online database.`);
}
try {
  await client.query("begin");
  await client.query("select pg_advisory_xact_lock(726354)"); // one setup at a time
  await client.query(await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"));
  const { rows } = await client.query("select count(*)::int as n from nickb.towns");
  if (rows[0].n === 0) {
    for (const [name, county, lat, lng, km] of towns) {
      const town = await client.query(
        `insert into nickb.towns (slug, name, county, lat, lng, road_km, duration_min)
         values ($1, $2, $3, $4, $5, $6, $7) returning id`,
        [slugify(name), name, county, lat, lng, km, durationMin(km)],
      );
      for (const d of sampleDepartures(km)) {
        await client.query(
          "insert into nickb.schedules (town_id, depart_time, bus_class, fare_kes) values ($1, $2, $3, $4)",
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
