import { describe, expect, it } from 'vitest';
import { isWebp } from './image';
import { fakeWebp } from './test-helpers';

describe('isWebp', () => {
  it('isWebp_webpSignature_returnsTrue', () => {
    expect(isWebp(fakeWebp())).toBe(true);
  });

  it('isWebp_pngBytes_returnsFalse', () => {
    const png = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0, 0, 0,
    ]);
    expect(isWebp(png)).toBe(false);
  });

  it('isWebp_tooShort_returnsFalse', () => {
    expect(isWebp(new Uint8Array(4))).toBe(false);
  });
});
