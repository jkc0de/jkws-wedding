"use server";

import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/admin-auth";
import { sideValues, type Side } from "@/lib/rsvp/schema";
import { getSeatingStore } from "@/lib/seating/store";
import { DEFAULT_CAPACITY, type SeatTable, type SeatingPlan } from "@/lib/seating/types";

export type SeatingResult = { ok: true; plan: SeatingPlan } | { ok: false; message: string; plan?: SeatingPlan };

const EXPIRED = "Your admin session has expired. Sign in again.";

async function run(fn: (plan: SeatingPlan) => Promise<string | void>): Promise<SeatingResult> {
  if (!(await isAdmin())) return { ok: false, message: EXPIRED };
  const store = await getSeatingStore();
  try {
    const error = await fn(await store.load());
    const plan = await store.load();
    if (error) return { ok: false, message: error, plan };
    revalidatePath("/admin/table");
    return { ok: true, plan };
  } catch (e) {
    console.error("Seating update failed", e);
    return { ok: false, message: "Could not save. Please try again." };
  }
}

function isSide(v: unknown): v is Side {
  return sideValues.includes(v as Side);
}

function cleanTable(input: Partial<SeatTable>) {
  const number = Math.trunc(Number(input.number));
  const capacity = Math.trunc(Number(input.capacity));
  if (!Number.isFinite(number) || number < 1 || number > 999) return "Table number must be between 1 and 999.";
  if (!Number.isFinite(capacity) || capacity < 1 || capacity > 30) return "Seats must be between 1 and 30.";
  if (!isSide(input.side)) return "Choose the bride's or groom's side.";
  return { number, capacity, side: input.side, name: String(input.name ?? "").trim().slice(0, 40) };
}

export async function addTable(side: Side) {
  return run(async (plan) => {
    if (!isSide(side)) return "Choose the bride's or groom's side.";
    const used = new Set(plan.tables.map((t) => t.number));
    let number = 1;
    while (used.has(number)) number++;
    await (await getSeatingStore()).addTable({
      id: crypto.randomUUID(),
      number,
      side,
      name: "",
      capacity: DEFAULT_CAPACITY,
    });
  });
}

export async function updateTable(id: string, input: Partial<SeatTable>) {
  return run(async (plan) => {
    const existing = plan.tables.find((t) => t.id === id);
    if (!existing) return "That table no longer exists.";
    const clean = cleanTable(input);
    if (typeof clean === "string") return clean;
    if (plan.tables.some((t) => t.id !== id && t.number === clean.number)) {
      return `Table ${clean.number} already exists.`;
    }
    await (await getSeatingStore()).updateTable({ ...existing, ...clean });
  });
}

export async function removeTable(id: string) {
  return run(async () => {
    await (await getSeatingStore()).removeTable(id);
  });
}

/** Seat people at a table, or unseat them with an empty `tableId`. */
export async function seatPeople(personKeys: string[], tableId: string) {
  return run(async (plan) => {
    const keys = personKeys.filter((k) => typeof k === "string" && k.length > 0 && k.length < 300).slice(0, 100);
    if (tableId && !plan.tables.some((t) => t.id === tableId)) return "That table no longer exists.";
    await (await getSeatingStore()).setSeats(keys, tableId || null);
  });
}
