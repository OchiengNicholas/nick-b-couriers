-- Upgrades a database from when every bus went to Nairobi. Does nothing on a newer one.
-- Runs after the Nairobi town has been added. Existing departures keep their times, fares and bookings.
alter table nickb.schedules drop constraint if exists schedules_town_id_depart_time_key;

do $$ begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'nickb' and table_name = 'towns' and column_name = 'road_km') then
    update nickb.schedules s set to_town_id = n.id, road_km = t.road_km, duration_min = t.duration_min
    from nickb.towns t, nickb.towns n
    where t.id = s.town_id and n.slug = 'nairobi' and s.to_town_id is null;
  end if;
end $$;

alter table nickb.schedules
  alter column to_town_id set not null,
  alter column road_km set not null,
  alter column duration_min set not null;
create unique index if not exists schedules_route on nickb.schedules (town_id, to_town_id, depart_time);
