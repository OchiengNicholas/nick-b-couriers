import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SeatPicker } from "@/components/seat-picker";
import { busClasses } from "@/lib/seats";
import { formatDate, isOpen } from "@/lib/time";
import { getTakenSeats, getTrip } from "@/lib/trips";

export const metadata: Metadata = { title: "Choose your seats" };

export default async function Seats({ params }: PageProps<"/trips/[scheduleId]/[date]">) {
  const { scheduleId, date } = await params;
  const trip = /^\d{1,9}$/.test(scheduleId) ? await getTrip(Number(scheduleId)) : null;
  if (!trip) notFound();
  const back = `/trips?from=${trip.from_slug}&to=${trip.to_slug}&date=${date}`;
  if (!isOpen(date, trip.depart_time)) redirect(back);
  const taken = await getTakenSeats(trip.schedule_id, date);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link href={back} className="link">Choose another bus</Link>
      <h1 className="mt-4 text-3xl font-extrabold sm:text-4xl">Choose your seats</h1>
      <p className="mt-1 text-slate">
        {trip.from_name} to {trip.to_name}, {formatDate(date)} at {trip.depart_time}. {busClasses[trip.bus_class].label} bus: {busClasses[trip.bus_class].detail}.
      </p>
      <SeatPicker scheduleId={trip.schedule_id} date={date} busClass={trip.bus_class} fare={trip.fare_kes} taken={taken} />
    </div>
  );
}
