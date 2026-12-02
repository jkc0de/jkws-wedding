/** Normalised key used to detect a resubmission by the same guest. */
export function nameKey(name: string) {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}
