import type { Sql } from "postgres";
import { getSql } from "@/lib/rsvp/store-postgres";
import type { Side } from "@/lib/rsvp/schema";
import type { SeatingStore } from "./store";

const globalForSchema = globalThis as unknown as { __seatingSchema?: Promise<void> };

function ensureSchema(sql: Sql): Promise<void> {
  globalForSchema.__seatingSchema ??= sql`
    CREATE TABLE IF NOT EXISTS seating_tables (
      id uuid PRIMARY KEY,
      number integer NOT NULL,
      side text NOT NULL,
      name text NOT NULL DEFAULT '',
      capacity integer NOT NULL DEFAULT 10,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `
    .then(
      () => sql`
        CREATE TABLE IF NOT EXISTS seat_assignments (
          person_key text PRIMARY KEY,
          table_id uuid NOT NULL REFERENCES seating_tables(id) ON DELETE CASCADE,
          updated_at timestamptz NOT NULL DEFAULT now()
        )
      `,
    )
    .then(() => undefined);
  // Let a failed attempt be retried on the next request.
  globalForSchema.__seatingSchema.catch(() => (globalForSchema.__seatingSchema = undefined));
  return globalForSchema.__seatingSchema;
}

type TableRow = { id: string; number: number; side: Side; name: string; capacity: number };

export function createPostgresSeatingStore(url: string): SeatingStore {
  const sql = getSql(url);

  return {
    async load() {
      await ensureSchema(sql);
      const [tables, seats] = await Promise.all([
        sql<TableRow[]>`SELECT id, number, side, name, capacity FROM seating_tables ORDER BY number`,
        sql<{ person_key: string; table_id: string }[]>`SELECT person_key, table_id FROM seat_assignments`,
      ]);
      return {
        tables: tables.map((t) => ({ ...t })),
        seats: Object.fromEntries(seats.map((s) => [s.person_key, s.table_id])),
      };
    },
    async addTable(t) {
      await ensureSchema(sql);
      await sql`
        INSERT INTO seating_tables (id, number, side, name, capacity)
        VALUES (${t.id}, ${t.number}, ${t.side}, ${t.name}, ${t.capacity})
      `;
    },
    async updateTable(t) {
      await ensureSchema(sql);
      await sql`
        UPDATE seating_tables
        SET number = ${t.number}, side = ${t.side}, name = ${t.name}, capacity = ${t.capacity}
        WHERE id = ${t.id}
      `;
    },
    async removeTable(id) {
      await ensureSchema(sql);
      await sql`DELETE FROM seating_tables WHERE id = ${id}`;
    },
    async setSeats(keys, tableId) {
      if (keys.length === 0) return;
      await ensureSchema(sql);
      if (tableId) {
        await sql`
          INSERT INTO seat_assignments (person_key, table_id)
          SELECT unnest(${keys}::text[]), ${tableId}::uuid
          ON CONFLICT (person_key) DO UPDATE SET table_id = EXCLUDED.table_id, updated_at = now()
        `;
      } else {
        await sql`DELETE FROM seat_assignments WHERE person_key = ANY(${keys}::text[])`;
      }
    },
  };
}
