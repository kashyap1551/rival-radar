// A feature's name written one way (RR-06, part C1), so that "Call recording" and "call-recordings" are one feature in the grid. A plural "s" is dropped, but not from "analysis", "status" or "access". Pure.

export function featureKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(" ")
    .map((word) => (word.length > 3 && /[^siu]s$/.test(word) ? word.slice(0, -1) : word))
    .join(" ");
}
