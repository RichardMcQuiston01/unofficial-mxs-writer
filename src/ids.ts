const MIN_ID = 1e14;
const MAX_ID = 9e15;

/**
 * Makes a random whole-number ID in the 15 to 16 digit range that Studio
 * uses. The result is below `Number.MAX_SAFE_INTEGER`, so it survives JSON.
 */
export function generateId(): number {
  const words = new Uint32Array(2);
  crypto.getRandomValues(words);
  const high = (words[0] ?? 0) & 0x1fffff;
  const low = words[1] ?? 0;
  const random53 = high * 2 ** 32 + low;
  return MIN_ID + (random53 % (MAX_ID - MIN_ID));
}

/** Makes an ID that is not already in `used`, and records it there. */
export function generateUniqueId(used: Set<number>): number {
  let id = generateId();
  while (used.has(id)) {
    id = generateId();
  }
  used.add(id);
  return id;
}
