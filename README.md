# Nick B Couriers bus booking

Passengers book a seat to Nairobi from any county in Kenya, pay by M-Pesa and print a receipt.
Built with Next.js and Postgres.

## Put it online

1. Create a **private** repository on GitHub and upload everything in this folder.
2. At [vercel.com/new](https://vercel.com/new), import that repository.
3. Add a Postgres database, for example Neon from Vercel's Storage tab. Check that the project has an
   environment variable called `DATABASE_URL`.
4. Add the environment variable `PAYMENT_PROVIDER` with the value `test`.
5. Deploy. The first deploy creates the tables and loads the towns and sample timetable.

The site now works from start to finish with test payments. Test tickets say "Not valid for travel".

## Take real M-Pesa payments

The till number, 3540644, is set in `lib/company.ts`. You also need these from Safaricom's Daraja portal
(developer.safaricom.co.ke), after going live there for your till:

| Variable | What it is |
| --- | --- |
| `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET` | The production app's keys |
| `MPESA_PASSKEY` | The production passkey |
| `MPESA_STORE_NUMBER` | The store (head office) number behind the till. It is not the till number |
| `MPESA_ENV` | `production` |
| `PAYMENT_PROVIDER` | `mpesa` |
| `APP_URL` | Your site's https address. Not needed on Vercel |

Add them in Vercel under Settings, Environment Variables, and deploy again. Never put them in the code.
**Make one small real payment yourself before you open the site to passengers.**

To try Safaricom's sandbox first, use the sandbox keys, `MPESA_ENV=sandbox`, and the sandbox shortcode as
`MPESA_STORE_NUMBER`. Sandbox tickets are also marked not valid for travel.

If money arrives after a booking's seats were released, no ticket is issued and the payment is saved as
`refund_due`. Check for these regularly, because refunds are made by hand:

```sql
select b.reference, b.phone, p.amount_kes, p.receipt_no
from payments p join bookings b on b.id = p.booking_id where p.status = 'refund_due';
```

## Before real passengers use it

The towns are real, but **the departure times, fares, bus types, distances and travel times are samples.**
Change them in your database's SQL editor. For example:

```sql
-- Change a fare
update schedules set fare_kes = 1800
where town_id = (select id from towns where slug = 'mombasa') and depart_time = '06:30';

-- Stop selling a departure (never delete one that has bookings)
update schedules set active = false
where town_id = (select id from towns where slug = 'mombasa') and depart_time = '19:00';

-- Add a departure
insert into schedules (town_id, depart_time, bus_class, fare_kes)
select id, '08:00', 'standard', 1700 from towns where slug = 'mombasa';
```

- Seat layouts are in `lib/seats.ts`.
- Your phone number and email for receipts go in `lib/company.ts`.

## Passenger list for one bus

```sql
select bs.seat, bs.passenger_name, b.phone, b.reference
from booking_seats bs
join bookings b on b.id = bs.booking_id and b.status = 'paid'
join schedules s on s.id = b.schedule_id
join towns t on t.id = s.town_id
where t.slug = 'mombasa' and b.travel_date = '2027-01-10' and s.depart_time = '06:30'
order by length(bs.seat), bs.seat;
```

## Run it on your own computer

You need Node.js 22 or later and a Postgres database.

```
npm install
cp .env.example .env      # then fill in DATABASE_URL
npm run db:setup
npm run dev
```

Open http://localhost:3000.

## How booking works

- Seats are held for 10 minutes while the passenger pays, then go back on sale.
- The database refuses to sell the same seat twice on one bus.
- Bookings open 60 days ahead and close 30 minutes before departure (`lib/time.ts`).
