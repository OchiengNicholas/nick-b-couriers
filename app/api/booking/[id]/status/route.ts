import { getBooking } from "@/lib/bookings";
import { promptState } from "@/lib/mpesa";

export async function GET(_: Request, { params }: RouteContext<"/api/booking/[id]/status">) {
  const { id } = await params;
  if (!(await getBooking(id))) return new Response(null, { status: 404 });
  const prompt = await promptState(id);
  const booking = await getBooking(id); // read again: the check above may have settled it
  return Response.json({ booking: booking!.status, prompt: prompt.status }, { headers: { "Cache-Control": "no-store" } });
}
