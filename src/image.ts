/**
 * Returns true when the bytes start like a WebP file (`RIFF` size `WEBP`).
 * xTool Studio stores every image in an MXS archive as WebP.
 */
export function isWebp(data: Uint8Array): boolean {
  if (data.length < 12) {
    return false;
  }
  const ascii = (start: number, end: number): string =>
    String.fromCharCode(...data.subarray(start, end));
  return ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP';
}
