import { databaseUrl } from "@/lib/rsvp/store";
import type { SeatTable, SeatingPlan } from "./types";

/**
 * Storage for the seating plan. Uses the same database as RSVPs when
 * DATABASE_URL is set, otherwise ./data/seating.json for local development.
 */
export interface SeatingStore {
  load(): Promise<SeatingPlan>;
  addTable(table: SeatTable): Promise<void>;
  updateTable(table: SeatTable): Promise<void>;
  /** Removes the table and unseats everyone at it. */
  removeTable(id: string): Promise<void>;
  /** Seat people at a table, or unseat them with `tableId` null. */
  setSeats(personKeys: string[], tableId: string | null): Promise<void>;
}

let store: SeatingStore | undefined;

export async function getSeatingStore(): Promise<SeatingStore> {
  if (store) return store;
  const url = databaseUrl();
  if (url) {
    const { createPostgresSeatingStore } = await import("./store-postgres");
    store = createPostgresSeatingStore(url);
  } else {
    const { jsonSeatingStore } = await import("./store-json");
    store = jsonSeatingStore;
  }
  return store;
}
