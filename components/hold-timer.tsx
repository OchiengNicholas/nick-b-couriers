"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function HoldTimer({ expiresAt }: { expiresAt: string }) {
  const router = useRouter();
  const [left, setLeft] = useState<number | null>(null); // null until the browser clock is known
  useEffect(() => {
    const tick = () => {
      const seconds = Math.max(0, Math.round((Date.parse(expiresAt) - Date.now()) / 1000));
      setLeft(seconds);
      if (seconds === 0) { clearInterval(timer); router.refresh(); }
    };
    const timer = setInterval(tick, 1000);
    tick();
    return () => clearInterval(timer);
  }, [expiresAt, router]);
  return (
    <p className="mt-1 text-slate">
      Your seats are held{left !== null && <> for <strong className="tabular-nums text-ink">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</strong></>}.
    </p>
  );
}
