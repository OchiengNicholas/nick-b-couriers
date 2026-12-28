// Creates the tables, then loads the towns and sample timetable if there are none yet.
// Safe to run again: it never overwrites fares or times that are already there.
import { readFile } from "node:fs/promises";
import pg from "pg";
import { durationMin, roadKm, sampleDepartures, slugify, towns } from "../db/towns.mjs";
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
  const { rowCount: hasTowns } = await client.query("select 1 from nickb.towns where slug = 'nairobi'");
  if (!hasTowns) {
    const column = (i) => towns.map((t) => t[i]);
    await client.query(
      `insert into nickb.towns (slug, name, county, lat, lng)
       select * from unnest($1::text[], $2::text[], $3::text[], $4::float8[], $5::float8[]) on conflict (slug) do nothing`,
      [column(0).map(slugify), column(0), column(1), column(2), column(3)],
    );
  }
  await client.query(await readFile(new URL("../db/any-route.sql", import.meta.url), "utf8"));
  if (!hasTowns) {
    const rows = towns.flatMap((from) => towns.filter((to) => to !== from).flatMap((to) => {
      const km = roadKm(from, to);
      return sampleDepartures(km).map((d) => [slugify(from[0]), slugify(to[0]), km, durationMin(km), d.time, d.busClass, d.fare]);
    }));
    const column = (i) => rows.map((r) => r[i]);
    // Routes that already have departures are left as they are.
    const added = await client.query(
      `insert into nickb.schedules (town_id, to_town_id, road_km, duration_min, depart_time, bus_class, fare_kes)
       select a.id, b.id, d.km, d.min, d.time, d.class, d.fare
       from unnest($1::text[], $2::text[], $3::int[], $4::int[], $5::time[], $6::text[], $7::int[])
         as d (origin, destination, km, min, time, class, fare)
       join nickb.towns a on a.slug = d.origin join nickb.towns b on b.slug = d.destination
       where not exists (select 1 from nickb.schedules s where s.town_id = a.id and s.to_town_id = b.id)`,
      [0, 1, 2, 3, 4, 5, 6].map(column),
    );
    console.log(`Database ready: ${towns.length} towns, ${added.rowCount} sample departures added.`);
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
