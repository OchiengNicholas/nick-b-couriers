"use client";

import { useActionState, useState } from "react";
import { findBooking } from "@/app/actions";

export function FindForm() {
  const [state, submit, pending] = useActionState(findBooking, {});
  const [reference, setReference] = useState("");
  const [phone, setPhone] = useState("");
  return (
    <form action={submit} className="panel mt-6 space-y-5 p-5 sm:p-7">
      <div>
        <label htmlFor="reference" className="label">Booking reference</label>
        <input id="reference" name="reference" required autoComplete="off" autoCapitalize="characters" placeholder="NB7K4M2X" className="field uppercase placeholder:normal-case"
          value={reference} onChange={(e) => setReference(e.target.value)} />
      </div>
      <div>
        <label htmlFor="phone" className="label">Phone number used to book</label>
        <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required placeholder="0712 345 678" className="field"
          value={phone} onChange={(e) => setPhone(e.target.value)} />
      </div>
      {state?.error && <p role="alert" className="error">{state.error}</p>}
      <button className="btn btn-primary w-full" disabled={pending}>Find ticket</button>
    </form>
  );
}
