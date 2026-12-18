import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readImageFile, readMxsFile, writeMxsFile } from './node';
import { createSetting } from './settings';
import { PROCESSING_TYPES } from './types';
import type { MxsMaterial } from './types';

let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'mxs-test-'));
});

afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

function sampleMaterial(): MxsMaterial {
  const setting = createSetting({
    name: 'Cut',
    deviceCode: 'ZY013',
    processingTypeCode: PROCESSING_TYPES.CUT,
    power: 90,
    speed: 14,
  });
  if (!setting.ok) throw new Error(setting.error);
  return { name: 'Plywood', settings: [setting.value] };
}

describe('file helpers', () => {
  it('writeMxsFile_thenReadMxsFile_roundTrips', async () => {
    const path = join(directory, 'out.mxs');
    const written = await writeMxsFile(path, [sampleMaterial()]);
    expect(written.ok).toBe(true);
    expect(written.ok && written.value).toBe((await readFile(path)).length);

    const read = await readMxsFile(path);
    expect(read.ok && read.value.materials[0]?.name).toBe('Plywood');
  });

  it('readMxsFile_missingFile_returnsError', async () => {
    const result = await readMxsFile(join(directory, 'nope.mxs'));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('Could not read');
  });

  it('writeMxsFile_badMaterial_returnsErrorAndWritesNothing', async () => {
    const path = join(directory, 'bad.mxs');
    const result = await writeMxsFile(path, []);
    expect(result.ok).toBe(false);
    await expect(readFile(path)).rejects.toThrow();
  });

  it('readImageFile_existingFile_returnsBytes', async () => {
    const result = await readImageFile(
      new URL('../fixtures/linen-co2-cut.mxs', import.meta.url).pathname
    );
    expect(result.ok).toBe(true);
  });
});
