"use client";

import { useMemo, useState, useTransition } from "react";
import { CheckIcon, Loader2Icon, PencilIcon, PlusIcon, PrinterIcon, SearchIcon, Trash2Icon, XIcon } from "lucide-react";
import { toast } from "sonner";
import type { Side } from "@/lib/rsvp/schema";
import { byName, sortTables, type Person, type SeatTable, type SeatingPlan } from "@/lib/seating/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "cn";
import { addTable, removeTable, seatPeople, updateTable, type SeatingResult } from "./actions";

const sides: { side: Side; label: string; chinese: string }[] = [
  { side: "bride", label: "Bride's side", chinese: "女方" },
  { side: "groom", label: "Groom's side", chinese: "男方" },
];

const selectClass =
  "h-8 rounded-lg border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50";

export function SeatingBoard({ people, initialPlan }: { people: Person[]; initialPlan: SeatingPlan }) {
  const [plan, setPlan] = useState(initialPlan);
  const [query, setQuery] = useState("");
  const [pending, startTransition] = useTransition();

  const tables = useMemo(() => sortTables(plan.tables), [plan.tables]);
  const tableIds = useMemo(() => new Set(tables.map((t) => t.id)), [tables]);
  const seatOf = (p: Person) => {
    const id = plan.seats[p.key];
    return id && tableIds.has(id) ? id : "";
  };
  const counts = useMemo(() => {
    const c = new Map<string, number>();
    for (const p of people) {
      const id = plan.seats[p.key];
      if (id) c.set(id, (c.get(id) ?? 0) + 1);
    }
    return c;
  }, [people, plan.seats]);

  const q = query.trim().toLowerCase();
  const visible = (p: Person) => !q || p.name.toLowerCase().includes(q) || p.partyName.toLowerCase().includes(q);
  const seatedTotal = people.filter((p) => seatOf(p)).length;

  /** Update the screen straight away, then replace it with what the server saved. */
  function apply(optimistic: (p: SeatingPlan) => SeatingPlan, action: () => Promise<SeatingResult>) {
    setPlan(optimistic);
    startTransition(async () => {
      const result = await action();
      if (result.plan) setPlan(result.plan);
      if (!result.ok) toast.error(result.message);
    });
  }

  function seat(keys: string[], tableId: string) {
    apply(
      (p) => {
        const seats = { ...p.seats };
        for (const k of keys) {
          if (tableId) seats[k] = tableId;
          else delete seats[k];
        }
        return { ...p, seats };
      },
      () => seatPeople(keys, tableId),
    );
  }

  function saveTable(id: string, values: Partial<SeatTable>) {
    apply(
      (p) => p,
      () => updateTable(id, values),
    );
  }

  function deleteTable(table: SeatTable) {
    const n = counts.get(table.id) ?? 0;
    const msg = n
      ? `Delete Table ${table.number}? The ${n} ${n === 1 ? "guest" : "guests"} at it will move back to "Not seated".`
      : `Delete Table ${table.number}?`;
    if (!window.confirm(msg)) return;
    apply(
      (p) => ({ ...p, tables: p.tables.filter((t) => t.id !== table.id) }),
      () => removeTable(table.id),
    );
  }

  function newTable(side: Side) {
    startTransition(async () => {
      const result = await addTable(side);
      if (result.plan) setPlan(result.plan);
      if (!result.ok) toast.error(result.message);
    });
  }

  const seatProps = { tables, counts };

  return (
    <div className="mt-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>
            <span className="font-medium text-foreground">{seatedTotal}</span> of {people.length} guests seated ·{" "}
            {tables.length} {tables.length === 1 ? "table" : "tables"}
          </span>
          {pending ? <Loader2Icon className="size-4 animate-spin" aria-label="Saving" /> : null}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" className="rounded-full">
            <a href="/admin/table/print?by=name" target="_blank" rel="noopener">
              <PrinterIcon className="size-4" />
              Print A–Z
            </a>
          </Button>
          <Button asChild variant="outline" className="rounded-full">
            <a href="/admin/table/print?by=table" target="_blank" rel="noopener">
              <PrinterIcon className="size-4" />
              Print by table
            </a>
          </Button>
        </div>
      </div>

      <div className="relative mt-4 sm:max-w-xs">
        <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Find a guest"
          className="pl-8"
          aria-label="Find a guest"
        />
      </div>

      <div className="mt-6 grid gap-8 md:grid-cols-2">
        {sides.map(({ side, label, chinese }) => {
          const sidePeople = people.filter((p) => p.side === side);
          const unseated = sidePeople.filter((p) => !seatOf(p) && visible(p));
          const parties = groupByParty(unseated);
          const sideTables = tables.filter((t) => t.side === side);

          return (
            <section key={side} aria-label={label} className="min-w-0">
              <div className="flex items-baseline justify-between border-b border-border/80 pb-2">
                <h2 className="font-serif text-2xl font-light">
                  {label} <span className="text-lg text-muted-foreground">{chinese}</span>
                </h2>
                <span className="text-xs text-muted-foreground">
                  {sidePeople.filter((p) => seatOf(p)).length} of {sidePeople.length} seated
                </span>
              </div>

              <Card className="mt-4 border-dashed border-border">
                <CardHeader>
                  <CardTitle className="text-sm font-medium">
                    Not seated yet <span className="text-muted-foreground">({unseated.length})</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {parties.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {q ? "No one matches." : "Everyone on this side has a seat."}
                    </p>
                  ) : (
                    parties.map((party) => (
                      <div key={party.rsvpId} className="rounded-lg bg-muted/40 p-2">
                        {party.people.length > 1 ? (
                          <div className="mb-1 flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-1.5">
                            <span className="text-xs text-muted-foreground">
                              Party of {party.people.length}
                            </span>
                            <SeatSelect
                              {...seatProps}
                              value=""
                              placeholder="Seat all at…"
                              onChange={(id) => id && seat(party.people.map((p) => p.key), id)}
                            />
                          </div>
                        ) : null}
                        <ul className="space-y-1">
                          {party.people.map((p) => (
                            <li key={p.key} className="flex items-center justify-between gap-2">
                              <PersonName person={p} />
                              <SeatSelect {...seatProps} value="" onChange={(id) => seat([p.key], id)} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <div className="mt-4 space-y-4">
                {sideTables.map((table) => {
                  const atTable = people.filter((p) => plan.seats[p.key] === table.id).sort(byName);
                  const shown = atTable.filter(visible);
                  if (q && shown.length === 0) return null;
                  return (
                    <TableCard
                      key={table.id}
                      table={table}
                      seated={atTable.length}
                      onSave={(v) => saveTable(table.id, v)}
                      onDelete={() => deleteTable(table)}
                    >
                      {shown.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No one seated yet.</p>
                      ) : (
                        <ul className="space-y-1">
                          {shown.map((p) => (
                            <li key={p.key} className="flex items-center justify-between gap-2">
                              <PersonName person={p} showSide={p.side !== table.side} />
                              <div className="flex shrink-0 items-center gap-1">
                                <SeatSelect {...seatProps} value={table.id} onChange={(id) => seat([p.key], id)} />
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="size-8 rounded-full text-muted-foreground"
                                  aria-label={`Unseat ${p.name}`}
                                  onClick={() => seat([p.key], "")}
                                >
                                  <XIcon className="size-4" />
                                </Button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </TableCard>
                  );
                })}
                <Button variant="outline" className="w-full rounded-full border-dashed" onClick={() => newTable(side)}>
                  <PlusIcon className="size-4" />
                  Add table ({label.toLowerCase()})
                </Button>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function groupByParty(people: Person[]) {
  const map = new Map<string, { rsvpId: string; partyName: string; people: Person[] }>();
  for (const p of people) {
    const party = map.get(p.rsvpId) ?? { rsvpId: p.rsvpId, partyName: p.partyName, people: [] };
    party.people.push(p);
    map.set(p.rsvpId, party);
  }
  return [...map.values()].sort((a, b) => byName({ name: a.partyName }, { name: b.partyName }));
}

function PersonName({ person, showSide }: { person: Person; showSide?: boolean }) {
  return (
    <span className="min-w-0 text-sm">
      <span className="font-medium">{person.name}</span>
      {person.isGuest ? (
        <span className="block truncate text-xs text-muted-foreground">Guest of {person.partyName}</span>
      ) : null}
      {showSide ? (
        <span className="block text-xs text-muted-foreground">
          {person.side === "bride" ? "Bride's side" : "Groom's side"}
        </span>
      ) : null}
    </span>
  );
}

function SeatSelect({
  tables,
  counts,
  value,
  placeholder,
  disabled,
  onChange,
}: {
  tables: SeatTable[];
  counts: Map<string, number>;
  value: string;
  placeholder?: string;
  disabled?: boolean;
  onChange: (tableId: string) => void;
}) {
  const option = (t: SeatTable) => {
    const n = counts.get(t.id) ?? 0;
    return (
      <option key={t.id} value={t.id}>
        Table {t.number}
        {t.name ? ` · ${t.name}` : ""} ({n}/{t.capacity})
      </option>
    );
  };
  return (
    <select
      className={cn(selectClass, "w-36 shrink-0")}
      value={value}
      disabled={disabled || tables.length === 0}
      onChange={(e) => onChange(e.target.value)}
      aria-label="Table"
    >
      <option value="">{tables.length === 0 ? "Add a table first" : (placeholder ?? (value ? "Not seated" : "Choose table…"))}</option>
      {sides.map(({ side, label }) => {
        const list = tables.filter((t) => t.side === side);
        return list.length ? (
          <optgroup key={side} label={label}>
            {list.map(option)}
          </optgroup>
        ) : null;
      })}
    </select>
  );
}

function TableCard({
  table,
  seated,
  onSave,
  onDelete,
  children,
}: {
  table: SeatTable;
  seated: number;
  onSave: (values: Partial<SeatTable>) => void;
  onDelete: () => void;
  children: React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const over = seated > table.capacity;

  return (
    <Card className={cn("border-border/80", over && "border-destructive/60")}>
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        {editing ? (
          <form
            className="grid w-full grid-cols-2 gap-2 sm:grid-cols-4"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              onSave({
                number: Number(f.get("number")),
                name: String(f.get("name") ?? ""),
                capacity: Number(f.get("capacity")),
                side: f.get("side") as Side,
              });
              setEditing(false);
            }}
          >
            <label className="text-xs text-muted-foreground">
              Table no.
              <Input name="number" type="number" min={1} max={999} defaultValue={table.number} required />
            </label>
            <label className="text-xs text-muted-foreground">
              Seats
              <Input name="capacity" type="number" min={1} max={30} defaultValue={table.capacity} required />
            </label>
            <label className="col-span-2 text-xs text-muted-foreground">
              Name (optional)
              <Input name="name" maxLength={40} defaultValue={table.name} placeholder="e.g. Family, Uni friends" />
            </label>
            <label className="col-span-2 text-xs text-muted-foreground">
              Side
              <select name="side" defaultValue={table.side} className={cn(selectClass, "block w-full")}>
                <option value="bride">Bride&apos;s side</option>
                <option value="groom">Groom&apos;s side</option>
              </select>
            </label>
            <div className="col-span-2 flex items-end justify-end gap-1">
              <Button type="button" variant="ghost" size="sm" className="rounded-full" onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" className="rounded-full">
                <CheckIcon className="size-4" />
                Save
              </Button>
            </div>
          </form>
        ) : (
          <>
            <div>
              <CardTitle className="font-serif text-xl font-normal">
                Table {table.number}
                {table.name ? <span className="text-muted-foreground"> · {table.name}</span> : null}
              </CardTitle>
              <p className={cn("text-xs text-muted-foreground", over && "font-medium text-destructive")}>
                {seated} / {table.capacity} seats{over ? " · over capacity" : ""}
              </p>
            </div>
            <div className="flex shrink-0 gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="size-8 rounded-full text-muted-foreground"
                aria-label={`Edit Table ${table.number}`}
                onClick={() => setEditing(true)}
              >
                <PencilIcon className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 rounded-full text-muted-foreground hover:text-destructive"
                aria-label={`Delete Table ${table.number}`}
                onClick={onDelete}
              >
                <Trash2Icon className="size-4" />
              </Button>
            </div>
          </>
        )}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
