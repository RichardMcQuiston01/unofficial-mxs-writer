import { readFile, writeFile } from 'node:fs/promises';
import { readMxs } from './reader';
import type { MxsFile, MxsMaterial, MxsResult, WriteMxsOptions } from './types';
import { writeMxs } from './writer';

/** Reads an `.mxs` file from disk. */
export async function readMxsFile(path: string): Promise<MxsResult<MxsFile>> {
  let data: Uint8Array;
  try {
    data = await readFile(path);
  } catch (error) {
    return {
      ok: false,
      error: `Could not read ${path}: ${describeError(error)}`,
    };
  }
  return readMxs(data);
}

/**
 * Writes materials to an `.mxs` file on disk. An existing file at `path`
 * is replaced.
 *
 * @returns The number of bytes written.
 */
export async function writeMxsFile(
  path: string,
  materials: MxsMaterial[],
  options: WriteMxsOptions = {}
): Promise<MxsResult<number>> {
  const written = writeMxs(materials, options);
  if (!written.ok) {
    return written;
  }
  try {
    await writeFile(path, written.value);
  } catch (error) {
    return {
      ok: false,
      error: `Could not write ${path}: ${describeError(error)}`,
    };
  }
  return { ok: true, value: written.value.length };
}

/**
 * Reads an image file for use as `coverData` or `effectData`. The file must
 * be WebP, which is what xTool Studio stores.
 */
export async function readImageFile(
  path: string
): Promise<MxsResult<Uint8Array>> {
  try {
    return { ok: true, value: new Uint8Array(await readFile(path)) };
  } catch (error) {
    return {
      ok: false,
      error: `Could not read ${path}: ${describeError(error)}`,
    };
  }
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
