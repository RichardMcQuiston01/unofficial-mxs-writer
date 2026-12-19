import { strToU8, zipSync } from 'fflate';

/** A few bytes that pass the WebP signature check. */
export function fakeWebp(fill = 0): Uint8Array {
  const bytes = new Uint8Array(24).fill(fill);
  bytes.set(strToU8('RIFF'), 0);
  bytes.set(strToU8('WEBP'), 8);
  return bytes;
}

/** Builds a ZIP archive from text and binary entries. */
export function makeZip(
  entries: Record<string, string | Uint8Array>
): Uint8Array {
  const files: Record<string, Uint8Array> = {};
  for (const [path, content] of Object.entries(entries)) {
    files[path] = typeof content === 'string' ? strToU8(content) : content;
  }
  return zipSync(files);
}
