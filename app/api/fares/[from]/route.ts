import { getFares } from "@/lib/trips";

export async function GET(_: Request, { params }: RouteContext<"/api/fares/[from]">) {
  return Response.json(await getFares((await params).from));
}
