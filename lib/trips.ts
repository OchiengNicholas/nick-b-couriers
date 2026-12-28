import "server-only";
import { db } from "./db";
import type { BusClass } from "./seats";

export type Town = { slug: string; name: string; county: string; lat: number; lng: number };

export type Fare = { slug: string; name: string; road_km: number; duration_min: number; fare_from: number };

export type Trip = {
  schedule_id: number; depart_time: string; bus_class: BusClass; fare_kes: number;
  from_name: string; from_slug: string; to_name: string; to_slug: string; duration_min: number; road_km: number;
};

const tripColumns = `s.id as schedule_id, to_char(s.depart_time, 'HH24:MI') as depart_time, s.bus_class, s.fare_kes,
  s.duration_min, s.road_km, f.name as from_name, f.slug as from_slug, t.name as to_name, t.slug as to_slug`;
const tripTables = `nickb.schedules s join nickb.towns f on f.id = s.town_id join nickb.towns t on t.id = s.to_town_id`;

// A seat is taken if it is paid for, or held by a booking whose hold has not run out.
const seatTaken = `(b.status = 'paid' or (b.status = 'pending' and b.hold_expires_at > now()))`;

export async function getTowns(): Promise<Town[]> {
  const { rows } = await db().query("select slug, name, county, lat, lng from nickb.towns order by name");
  return rows;
}

/** Everywhere a town has buses to, with the lowest fare to each. */
export async function getFares(from: string): Promise<Fare[]> {
  const { rows } = await db().query(
    `select t.slug, t.name, min(s.road_km) as road_km, min(s.duration_min) as duration_min, min(s.fare_kes) as fare_from
     from ${tripTables} where f.slug = $1 and s.active group by t.id order by t.name`,
    [from],
  );
  return rows;
}

export async function getTrips(from: string, to: string, date: string): Promise<(Trip & { taken: number })[]> {
  const { rows } = await db().query(
    `select ${tripColumns},
       (select count(*)::int from nickb.booking_seats bs join nickb.bookings b on b.id = bs.booking_id
        where bs.schedule_id = s.id and bs.travel_date = $3 and ${seatTaken}) as taken
     from ${tripTables}
     where f.slug = $1 and t.slug = $2 and s.active order by s.depart_time`,
    [from, to, date],
  );
  return rows;
}

export async function getTrip(scheduleId: number): Promise<Trip | null> {
  const { rows } = await db().query(
    `select ${tripColumns} from ${tripTables} where s.id = $1 and s.active`,
    [scheduleId],
  );
  return rows[0] ?? null;
}

export async function getTakenSeats(scheduleId: number, date: string): Promise<string[]> {
  const { rows } = await db().query(
    `select bs.seat from nickb.booking_seats bs join nickb.bookings b on b.id = bs.booking_id
     where bs.schedule_id = $1 and bs.travel_date = $2 and ${seatTaken}`,
    [scheduleId, date],
  );
  return rows.map((r) => r.seat);
}
