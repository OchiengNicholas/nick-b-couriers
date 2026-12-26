import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 sm:px-6">
      <h1 className="text-3xl font-extrabold">We could not find that page</h1>
      <p className="mt-3 text-slate">The link may be incomplete, or the bus may no longer be running.</p>
      <Link href="/" className="btn btn-primary mt-8">Search for a bus</Link>
    </div>
  );
}
