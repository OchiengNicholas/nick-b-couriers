import "server-only";
import { db } from "./db";
import type { BusClass } from "./seats";

export type Town = {
  slug: string; name: string; county: string; lat: number; lng: number;
  road_km: number; duration_min: number; fare_from: number;
};

export type Trip = {
  schedule_id: number; depart_time: string; bus_class: BusClass; fare_kes: number;
  town: string; slug: string; county: string; duration_min: number; road_km: number;
};

const tripColumns = `s.id as schedule_id, to_char(s.depart_time, 'HH24:MI') as depart_time, s.bus_class, s.fare_kes,
  t.name as town, t.slug, t.county, t.duration_min, t.road_km`;

// A seat is taken if it is paid for, or held by a booking whose hold has not run out.
const seatTaken = `(b.status = 'paid' or (b.status = 'pending' and b.hold_expires_at > now()))`;

export async function getTowns(): Promise<Town[]> {
  const { rows } = await db().query(
    `select t.slug, t.name, t.county, t.lat, t.lng, t.road_km, t.duration_min, min(s.fare_kes) as fare_from
     from nickb.towns t join nickb.schedules s on s.town_id = t.id and s.active
     group by t.id order by t.name`,
  );
  return rows;
}

export async function getTrips(slug: string, date: string): Promise<(Trip & { taken: number })[]> {
  const { rows } = await db().query(
    `select ${tripColumns},
       (select count(*)::int from nickb.booking_seats bs join nickb.bookings b on b.id = bs.booking_id
        where bs.schedule_id = s.id and bs.travel_date = $2 and ${seatTaken}) as taken
     from nickb.schedules s join nickb.towns t on t.id = s.town_id
     where t.slug = $1 and s.active order by s.depart_time`,
    [slug, date],
  );
  return rows;
}

export async function getTrip(scheduleId: number): Promise<Trip | null> {
  const { rows } = await db().query(
    `select ${tripColumns} from nickb.schedules s join nickb.towns t on t.id = s.town_id where s.id = $1 and s.active`,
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
