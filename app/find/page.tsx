import type { Metadata } from "next";
import { FindForm } from "@/components/find-form";

export const metadata: Metadata = { title: "Find my ticket" };

export default function Find() {
  return (
    <div className="mx-auto max-w-lg px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-extrabold sm:text-4xl">Find my ticket</h1>
      <p className="mt-2 text-slate">Open a paid booking to see it or print it again.</p>
      <FindForm />
    </div>
  );
}
