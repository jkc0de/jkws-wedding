import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { SeatingPlan } from "./types";
import type { SeatingStore } from "./store";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "seating.json");

async function read(): Promise<SeatingPlan> {
  try {
    return JSON.parse(await readFile(DATA_FILE, "utf8")) as SeatingPlan;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { tables: [], seats: {} };
    throw error;
  }
}

let queue: Promise<unknown> = Promise.resolve();

/** Read, change and write the file one request at a time. */
function change(fn: (plan: SeatingPlan) => void): Promise<void> {
  const run = queue.then(async () => {
    const plan = await read();
    fn(plan);
    await mkdir(DATA_DIR, { recursive: true });
    await writeFile(DATA_FILE, JSON.stringify(plan, null, 2), "utf8");
  });
  queue = run.catch(() => undefined);
  return run;
}

export const jsonSeatingStore: SeatingStore = {
  load: read,
  addTable: (table) => change((p) => void p.tables.push(table)),
  updateTable: (table) =>
    change((p) => {
      p.tables = p.tables.map((t) => (t.id === table.id ? table : t));
    }),
  removeTable: (id) =>
    change((p) => {
      p.tables = p.tables.filter((t) => t.id !== id);
      for (const [key, tableId] of Object.entries(p.seats)) if (tableId === id) delete p.seats[key];
    }),
  setSeats: (keys, tableId) =>
    change((p) => {
      for (const key of keys) {
        if (tableId) p.seats[key] = tableId;
        else delete p.seats[key];
      }
    }),
};
