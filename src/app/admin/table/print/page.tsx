import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";
import { isAdmin } from "@/lib/admin-auth";
import { getRsvpStore } from "@/lib/rsvp/store";
import { getSeatingStore } from "@/lib/seating/store";
import { byName, peopleFrom, sortTables, type Person } from "@/lib/seating/types";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import { PrintButton } from "./print-button";

export const metadata: Metadata = {
  title: "Seating list — Admin",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ by?: string | string[] }> };

const sideLabel = { bride: "Bride's side 女方", groom: "Groom's side 男方" } as const;

export default async function SeatingPrintPage({ searchParams }: Props) {
  if (!(await isAdmin())) redirect("/admin");

  const { by } = await searchParams;
  const view = (Array.isArray(by) ? by[0] : by) === "table" ? "table" : "name";

  const [rsvps, plan] = await Promise.all([
    getRsvpStore().then((s) => s.list()),
    getSeatingStore().then((s) => s.load()),
  ]);
  const people = peopleFrom(rsvps).sort(byName);
  const tables = sortTables(plan.tables);
  const tableById = new Map(tables.map((t) => [t.id, t]));
  const tableOf = (p: Person) => tableById.get(plan.seats[p.key] ?? "");
  const unseated = people.filter((p) => !tableOf(p));

  return (
    <main className="flex-1 px-4 py-10 sm:px-6 print:p-0">
      <div className="mx-auto max-w-4xl print:max-w-none">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href="/admin/table"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeftIcon className="size-4" />
            Seating
          </Link>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant={view === "name" ? "default" : "outline"} className="rounded-full">
              <Link href="/admin/table/print?by=name">A–Z by name</Link>
            </Button>
            <Button asChild variant={view === "table" ? "default" : "outline"} className="rounded-full">
              <Link href="/admin/table/print?by=table">By table</Link>
            </Button>
            <PrintButton />
          </div>
        </div>

        <header className="mb-6 border-b border-border pb-3 text-center">
          <p className="text-xs uppercase tracking-[0.25em] text-muted-foreground">
            Wong Wai Seun &amp; Jordan Koh · 23 January 2027
          </p>
          <h1 className="mt-1 font-serif text-3xl font-light">
            Seating list · {view === "name" ? "by name" : "by table"}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {people.length} guests · {tables.length} tables
            {unseated.length ? ` · ${unseated.length} not seated yet` : ""}
          </p>
        </header>

        {view === "name" ? (
          <ByName people={people} tableOf={tableOf} />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 print:grid-cols-2">
            {tables.map((t) => {
              const seated = people.filter((p) => plan.seats[p.key] === t.id);
              return (
                <TableBlock
                  key={t.id}
                  title={`Table ${t.number}${t.name ? ` · ${t.name}` : ""}`}
                  subtitle={`${sideLabel[t.side]} · ${seated.length}/${t.capacity}`}
                  people={seated}
                />
              );
            })}
            {unseated.length ? (
              <TableBlock title="Not seated yet" subtitle={`${unseated.length} guests`} people={unseated} muted />
            ) : null}
          </div>
        )}
      </div>
    </main>
  );
}

function ByName({ people, tableOf }: { people: Person[]; tableOf: (p: Person) => { number: number } | undefined }) {
  const groups = new Map<string, Person[]>();
  for (const p of people) {
    const letter = /[a-z]/i.test(p.name[0] ?? "") ? p.name[0].toUpperCase() : "#";
    groups.set(letter, [...(groups.get(letter) ?? []), p]);
  }
  return (
    <div className="columns-1 gap-8 sm:columns-2 print:columns-2">
      {[...groups].map(([letter, list]) => (
        <section key={letter} className="mb-4 break-inside-avoid-column">
          <h2 className="mb-1 border-b border-border/70 font-serif text-lg">{letter}</h2>
          <ul className="text-sm">
            {list.map((p) => {
              const t = tableOf(p);
              return (
                <li key={p.key} className="flex items-baseline gap-2 py-0.5 break-inside-avoid">
                  <span className="min-w-0">
                    {p.name}
                    {p.isGuest ? (
                      <span className="text-xs text-muted-foreground"> (guest of {p.partyName})</span>
                    ) : null}
                  </span>
                  <span className="flex-1 border-b border-dotted border-border" aria-hidden />
                  <span className={cn("shrink-0 font-medium tabular-nums", !t && "text-muted-foreground")}>
                    {t ? `Table ${t.number}` : "—"}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function TableBlock({
  title,
  subtitle,
  people,
  muted,
}: {
  title: string;
  subtitle: string;
  people: Person[];
  muted?: boolean;
}) {
  return (
    <section className={cn("break-inside-avoid rounded-lg border border-border p-3", muted && "border-dashed")}>
      <h2 className="font-serif text-xl">{title}</h2>
      <p className="text-xs text-muted-foreground">{subtitle}</p>
      {people.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">No one seated.</p>
      ) : (
        <ol className="mt-2 list-decimal pl-5 text-sm">
          {people.map((p) => (
            <li key={p.key}>
              {p.name}
              {p.isGuest ? <span className="text-xs text-muted-foreground"> (guest of {p.partyName})</span> : null}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
