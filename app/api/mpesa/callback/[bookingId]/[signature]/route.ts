import { mpesaConfig } from "@/lib/mpesa-config";
import { isGenuineCallback, settle } from "@/lib/mpesa";

type Callback = {
  Body?: { stkCallback?: {
    CheckoutRequestID?: string; ResultCode?: number | string;
    CallbackMetadata?: { Item?: { Name: string; Value?: string | number }[] };
  } };
};

export async function POST(request: Request, { params }: RouteContext<"/api/mpesa/callback/[bookingId]/[signature]">) {
  const { bookingId, signature } = await params;
  if (!mpesaConfig() || !isGenuineCallback(bookingId, signature)) return new Response(null, { status: 404 });

  const body = (await request.json().catch(() => null)) as Callback | null;
  const callback = body?.Body?.stkCallback;
  if (!callback?.CheckoutRequestID || callback.ResultCode === undefined) return new Response(null, { status: 400 });

  const item = (name: string) => callback.CallbackMetadata?.Item?.find((i) => i.Name === name)?.Value;
  const amount = item("Amount");
  const receipt = item("MpesaReceiptNumber");
  await settle(bookingId, callback.CheckoutRequestID, {
    code: String(callback.ResultCode),
    amount: amount === undefined ? undefined : Math.round(Number(amount)),
    receipt: receipt === undefined ? undefined : String(receipt),
  });
  return Response.json({ ResultCode: 0, ResultDesc: "Accepted" });
}
