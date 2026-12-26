"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { payWithMpesa, payWithTest } from "@/app/actions";
import { kes } from "@/lib/format";
import type { PromptState } from "@/lib/mpesa";

export function TestPay({ id, total, till }: { id: string; total: number; till: string }) {
  const [state, submit, pending] = useActionState(payWithTest, {});
  return (
    <form action={submit} className="space-y-5">
      <h2 className="text-xl font-extrabold">Test payment</h2>
      <p>
        This stands in for M-Pesa while the site is being set up. No money moves. On the live site, passengers get a
        prompt on their phone to pay till <strong>{till}</strong>.
      </p>
      <input type="hidden" name="id" value={id} />
      {state?.error && <p role="alert" className="error">{state.error}</p>}
      <div className="flex flex-wrap gap-3">
        <button className="btn btn-primary" disabled={pending}>Complete test payment of {kes(total)}</button>
        <button className="btn btn-quiet" name="outcome" value="fail" disabled={pending}>Try a declined payment</button>
      </div>
    </form>
  );
}

export function MpesaPay({ id, total, phone, till, prompt }: {
  id: string; total: number; phone: string; till: string; prompt: PromptState;
}) {
  const router = useRouter();
  const [state, submit, sending] = useActionState(payWithMpesa, {});
  const [payer, setPayer] = useState(phone.startsWith("+254") ? phone.replace("+254", "0") : "");
  const waiting = prompt.status === "pending";

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/booking/${id}/status`, { cache: "no-store" });
        if (!res.ok) return;
        const now = (await res.json()) as { booking: string; prompt: string };
        if (now.booking !== "pending" || now.prompt !== "pending") { clearInterval(timer); router.refresh(); }
      } catch { /* offline for a moment: the next check will catch up */ }
    }, 3000);
    return () => clearInterval(timer);
  }, [waiting, id, router]);

  if (waiting) {
    return (
      <div role="status">
        <h2 className="text-xl font-extrabold">Check your phone</h2>
        <p className="mt-3">Enter your <span className="whitespace-nowrap">M-Pesa</span> PIN to pay <strong>{kes(total)}</strong> to till <strong>{till}</strong>. Your ticket appears here once M-Pesa confirms it.</p>
        <p className="mt-3 text-slate">This can take up to a minute. Keep this page open.</p>
      </div>
    );
  }
  const error = state?.error ?? prompt.message;
  return (
    <form action={submit} className="space-y-5">
      <h2 className="text-xl font-extrabold">Pay with M-Pesa</h2>
      <p>We will send a prompt to your phone. Enter your <span className="whitespace-nowrap">M-Pesa</span> PIN there to pay till <strong>{till}</strong>.</p>
      <input type="hidden" name="id" value={id} />
      <div>
        <label htmlFor="payer" className="label">Safaricom number that will pay</label>
        <input id="payer" name="phone" type="tel" inputMode="tel" required className="field" value={payer} onChange={(e) => setPayer(e.target.value)} />
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      <button className="btn btn-primary w-full" disabled={sending}>{sending ? "Sending the prompt…" : `Pay ${kes(total)}`}</button>
    </form>
  );
}
