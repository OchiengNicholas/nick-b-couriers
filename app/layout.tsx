import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "@fontsource-variable/overpass";
import "./globals.css";
import { company } from "@/lib/company";
import { isLive } from "@/lib/payments";

export const metadata: Metadata = {
  title: { default: `${company.name}: bus tickets to Nairobi`, template: `%s | ${company.name}` },
  description: "Book a bus seat to Nairobi from any county in Kenya, pay by M-Pesa and print your ticket.",
};
export const viewport: Viewport = { themeColor: "#205375" };
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-KE">
      <body className="flex min-h-dvh flex-col antialiased">
        {!isLive() && (
          <p className="no-print bg-ink px-4 py-2 text-center text-sm text-white">
            Test site. No money is taken and tickets are not valid for travel.
          </p>
        )}
        <header className="no-print bg-navy text-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
            <Link href="/" className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight">
              <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
                <path d="M4 20 17 7" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
                <circle cx="17" cy="7" r="5" fill="var(--color-orange)" />
              </svg>
              <span className="pt-1">{company.name}</span>
            </Link>
            <Link href="/find" className="pt-1 font-semibold underline-offset-4 hover:underline">Find my ticket</Link>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="no-print mx-auto w-full max-w-6xl px-4 py-8 text-sm text-slate sm:px-6">
          {[company.name, company.phone, company.email].filter(Boolean).join(" · ")}
        </footer>
      </body>
    </html>
  );
}
