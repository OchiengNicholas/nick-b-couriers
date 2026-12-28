import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import { PrintButton } from "@/components/print-button";
import { getBooking } from "@/lib/bookings";
import { company } from "@/lib/company";
import { kes } from "@/lib/format";
import { isRealPayment } from "@/lib/payments";
import { busClasses } from "@/lib/seats";
import { arrival, formatDate, formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Your ticket" };

export default async function Ticket({ params }: PageProps<"/booking/[id]">) {
  const { id } = await params;
  const b = await getBooking(id);
  if (!b) notFound();
  if (b.held) redirect(`/booking/${id}/pay`);

  if (b.status !== "paid" || !b.payment) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-extrabold">{b.refund_due ? "Your payment needs a refund" : "These seats are no longer held"}</h1>
        <p className="mt-3 text-slate">
          {b.refund_due
            ? `M-Pesa took your payment after the seats had been released, so no ticket was issued. Contact ${company.name} with reference ${b.reference} to get your money back.`
            : "The time to pay ran out, so the seats went back on sale. No ticket was issued."}
        </p>
        <Link href={`/trips/${b.schedule_id}/${b.travel_date}`} className="btn btn-primary mt-8">Choose seats again</Link>
      </div>
    );
  }

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  const qr = await QRCode.toString(`${proto}://${host}/booking/${id}`, { type: "svg", margin: 0, color: { dark: "#0d2536", light: "#0000" } });
  const arrives = arrival(b.travel_date, b.depart_time, b.duration_min);
  const real = isRealPayment(b.payment.provider);
  const facts = [
    ["Travel date", formatDate(b.travel_date)],
    ["Bus", busClasses[b.bus_class].label],
    ["Phone", b.phone],
    ["Paid on", formatDateTime(b.paid_at!)],
    ["Paid with", real ? `M-Pesa, till ${company.mpesaTill}` : "Test payment"],
    [b.payment.receipt ? "M-Pesa code" : "Payment reference", b.payment.receipt ?? b.payment.ref],
  ];

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 print:max-w-none print:p-0">
      <div className="no-print mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold sm:text-4xl">Your seats are booked</h1>
          <p className="mt-1 text-slate">Print this receipt and show it when you board.</p>
        </div>
        <PrintButton />
      </div>

      <article className="receipt overflow-hidden rounded-lg bg-white" aria-label="Receipt and ticket">
        <header className="flex items-start justify-between gap-4 bg-navy px-6 py-5 text-white">
          <div>
            <p className="text-xl font-extrabold">{company.name}</p>
            <p className="text-mist">Receipt and bus ticket</p>
          </div>
          <div className="text-right">
            <p className="text-sm text-mist">Reference</p>
            <p className="text-xl font-extrabold tracking-wider">{b.reference}</p>
          </div>
        </header>
        {!real && <p className="bg-orange px-6 pt-2.5 pb-2 text-center font-bold">Test ticket. Not valid for travel.</p>}

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 px-6 pt-6">
          <div><p className="text-2xl font-extrabold">{b.from_name}</p><p className="text-lg tabular-nums">{b.depart_time}</p></div>
          <svg viewBox="0 0 90 12" className="w-20 sm:w-36" role="img" aria-label="to">
            <path d="M5 6h74" stroke="var(--color-sky)" strokeWidth="2" /><circle cx="5" cy="6" r="3" fill="var(--color-navy)" /><circle cx="83" cy="6" r="5" fill="var(--color-orange)" />
          </svg>
          <div className="text-right"><p className="text-2xl font-extrabold">{b.to_name}</p><p className="text-lg tabular-nums">about {arrives.clock}{arrives.laterDay && `, ${arrives.laterDay}`}</p></div>
        </div>

        <div className="flex flex-col gap-6 px-6 pt-6 sm:flex-row sm:justify-between print:flex-row print:justify-between">
          <dl className="grid flex-1 grid-cols-2 gap-x-6 gap-y-4">
            {facts.map(([label, value]) => (
              <div key={label} className="min-w-0"><dt className="text-sm text-slate">{label}</dt><dd className="font-semibold break-words">{value}</dd></div>
            ))}
          </dl>
          <div className="size-32 shrink-0" role="img" aria-label="QR code linking to this ticket" dangerouslySetInnerHTML={{ __html: qr }} />
        </div>

        <table className="mx-6 mt-6 mb-6 w-[calc(100%-3rem)] text-left">
          <thead><tr className="border-b-2 border-navy text-sm"><th className="py-2 pr-4">Seat</th><th className="py-2">Passenger</th><th className="py-2 text-right">Fare</th></tr></thead>
          <tbody>
            {b.seats.map((s) => (
              <tr key={s.seat} className="border-b border-line"><td className="py-3 pr-4 font-extrabold">{s.seat}</td><td className="py-3 break-words">{s.name}</td><td className="py-3 text-right tabular-nums">{kes(s.fare)}</td></tr>
            ))}
          </tbody>
          <tfoot><tr><td className="pt-4 font-bold" colSpan={2}>Total paid</td><td className="pt-4 text-right text-xl font-extrabold tabular-nums">{kes(b.total_kes)}</td></tr></tfoot>
        </table>
        {(company.phone || company.email) && (
          <p className="border-t border-line px-6 py-4 text-sm text-slate">Questions? {[company.phone, company.email].filter(Boolean).join(" or ")}</p>
        )}
      </article>
      <p className="no-print mt-4 text-sm text-slate">Lost this page? Use “Find my ticket” with your reference and phone number.</p>
    </div>
  );
}
