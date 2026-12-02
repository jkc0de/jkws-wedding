import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeftIcon, TriangleAlertIcon } from "lucide-react";
import { isAdmin } from "@/lib/admin-auth";
import { getRsvpStore } from "@/lib/rsvp/store";
import { getSeatingStore } from "@/lib/seating/store";
import { peopleFrom, type Person, type SeatingPlan } from "@/lib/seating/types";
import { Card, CardContent } from "@/components/ui/card";
import { SeatingBoard } from "./seating-board";

export const metadata: Metadata = {
  title: "Seating — Admin",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function SeatingPage() {
  if (!(await isAdmin())) redirect("/admin");

  let people: Person[] = [];
  let plan: SeatingPlan = { tables: [], seats: {} };
  let loadError: string | undefined;
  try {
    const [rsvps, seating] = await Promise.all([
      getRsvpStore().then((s) => s.list()),
      getSeatingStore().then((s) => s.load()),
    ]);
    people = peopleFrom(rsvps);
    plan = seating;
  } catch (error) {
    console.error("Seating: failed to load", error);
    loadError = error instanceof Error ? error.message : "Unknown error";
  }

  return (
    <main className="flex-1 px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeftIcon className="size-4" />
          RSVPs
        </Link>
        <p className="section-eyebrow mt-6">Admin</p>
        <h1 className="mt-2 font-serif text-4xl font-light">Seating</h1>

        {loadError ? (
          <Card className="mt-8 border-destructive/40 bg-destructive/5">
            <CardContent className="flex items-start gap-3 py-4 text-sm">
              <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-destructive" />
              <div>
                <p className="font-medium text-destructive">Could not load the seating plan.</p>
                <p className="mt-1 text-muted-foreground">Error: {loadError}</p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <SeatingBoard people={people} initialPlan={plan} />
        )}
      </div>
    </main>
  );
}
