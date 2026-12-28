-- Everything lives in its own schema, so the app can share a database with another project.
create schema if not exists nickb;

create table if not exists nickb.towns (
  id           serial primary key,
  slug         text not null unique,
  name         text not null,
  county       text not null,
  lat          double precision not null,
  lng          double precision not null
);

-- One row per daily departure from one town to another.
create table if not exists nickb.schedules (
  id           serial primary key,
  town_id      integer not null references nickb.towns(id),  -- where the bus leaves from
  to_town_id   integer references nickb.towns(id),           -- where it goes
  road_km      integer check (road_km > 0),
  duration_min integer check (duration_min > 0),
  depart_time  time not null,
  bus_class    text not null check (bus_class in ('standard', 'executive')),
  fare_kes     integer not null check (fare_kes > 0),
  active       boolean not null default true
);

-- Older databases: distance and travel time used to belong to the town, measured to Nairobi.
alter table nickb.schedules
  add column if not exists to_town_id integer references nickb.towns(id),
  add column if not exists road_km integer check (road_km > 0),
  add column if not exists duration_min integer check (duration_min > 0);
do $$ begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'nickb' and table_name = 'towns' and column_name = 'road_km') then
    alter table nickb.towns alter column road_km drop not null, alter column duration_min drop not null;
  end if;
end $$;

create table if not exists nickb.bookings (
  id              uuid primary key default gen_random_uuid(),
  reference       text not null unique,
  schedule_id     integer not null references nickb.schedules(id),
  travel_date     date not null,
  status          text not null default 'pending'
                  check (status in ('pending', 'paid', 'expired', 'cancelled')),
  phone           text not null,
  seat_count      integer not null check (seat_count > 0),
  total_kes       integer not null check (total_kes > 0),
  hold_expires_at timestamptz not null,
  created_at      timestamptz not null default now(),
  prompt_sent_at  timestamptz,
  paid_at         timestamptz
);
create index if not exists bookings_trip on nickb.bookings (schedule_id, travel_date);

-- The unique key is what makes it impossible to sell a seat twice.
-- Rows are removed when an unpaid hold expires or is cancelled.
create table if not exists nickb.booking_seats (
  booking_id     uuid not null references nickb.bookings(id) on delete cascade,
  schedule_id    integer not null references nickb.schedules(id),
  travel_date    date not null,
  seat           text not null,
  passenger_name text not null,
  fare_kes       integer not null,
  primary key (schedule_id, travel_date, seat)
);
create index if not exists booking_seats_booking on nickb.booking_seats (booking_id);

create table if not exists nickb.payments (
  id           uuid primary key default gen_random_uuid(),
  booking_id   uuid not null references nickb.bookings(id),
  provider     text not null,
  provider_ref text not null,
  receipt_no   text,  -- the M-Pesa code the passenger gets by SMS
  amount_kes   integer not null,
  status       text not null check (status in ('succeeded', 'failed', 'refund_due')),
  created_at   timestamptz not null default now(),
  unique (provider, provider_ref)
);

-- One row per M-Pesa prompt sent to a phone.
create table if not exists nickb.mpesa_requests (
  checkout_request_id text primary key,
  booking_id   uuid not null references nickb.bookings(id),
  phone        text not null,
  amount_kes   integer not null,
  status       text not null default 'pending' check (status in ('pending', 'succeeded', 'failed')),
  result_code  text,
  checked_at   timestamptz,
  created_at   timestamptz not null default now()
);
create index if not exists mpesa_requests_booking on nickb.mpesa_requests (booking_id, created_at);
