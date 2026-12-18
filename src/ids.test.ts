import { describe, expect, it } from 'vitest';
import { generateId, generateUniqueId } from './ids';

describe('generateId', () => {
  it('generateId_manyCalls_staysInSafeRange', () => {
    for (let index = 0; index < 1000; index++) {
      const id = generateId();
      expect(Number.isSafeInteger(id)).toBe(true);
      expect(id).toBeGreaterThanOrEqual(1e14);
      expect(id).toBeLessThan(9e15);
    }
  });
});

describe('generateUniqueId', () => {
  it('generateUniqueId_usedSet_recordsAndAvoidsIds', () => {
    const used = new Set<number>();
    const ids = Array.from({ length: 100 }, () => generateUniqueId(used));
    expect(new Set(ids).size).toBe(100);
    expect(used.size).toBe(100);
  });
});
