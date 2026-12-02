import type { Rsvp, Side } from "@/lib/rsvp/schema";
import { nameKey } from "@/lib/rsvp/name-key";

export const DEFAULT_CAPACITY = 10;

export type SeatTable = {
  id: string;
  number: number;
  side: Side;
  name: string;
  capacity: number;
};

/** All tables plus who sits where (person key → table id). */
export type SeatingPlan = {
  tables: SeatTable[];
  seats: Record<string, string>;
};

/** One attending person: the RSVP's main guest or one of their additional guests. */
export type Person = {
  key: string;
  name: string;
  rsvpId: string;
  /** Name on the RSVP this person came with. */
  partyName: string;
  side: Side;
  isGuest: boolean;
};

/**
 * Everyone attending, one entry per person. Keys are built from the RSVP id
 * and the person's name, so editing an RSVP keeps existing seats where it can.
 */
export function peopleFrom(rsvps: Rsvp[]): Person[] {
  const people: Person[] = [];
  for (const r of rsvps) {
    if (r.attendance !== "accept") continue;
    const seen = new Map<string, number>();
    [r.fullName, ...r.guests].forEach((name, i) => {
      const base = nameKey(name);
      const count = (seen.get(base) ?? 0) + 1;
      seen.set(base, count);
      people.push({
        key: `${r.id}:${base}${count > 1 ? `#${count}` : ""}`,
        name,
        rsvpId: r.id,
        partyName: r.fullName,
        side: r.side,
        isGuest: i > 0,
      });
    });
  }
  return people;
}

export function sortTables(tables: SeatTable[]) {
  return [...tables].sort((a, b) => a.number - b.number);
}

export function byName(a: { name: string }, b: { name: string }) {
  return a.name.localeCompare(b.name, "en", { sensitivity: "base" });
}
