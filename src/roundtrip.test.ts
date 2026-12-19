import { readdirSync, readFileSync } from 'node:fs';
import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { readMxs } from './reader';
import { writeMxs } from './writer';

const fixtureDirectory = new URL('../fixtures/', import.meta.url);
const fixtureNames = readdirSync(fixtureDirectory)
  .filter((name) => name.endsWith('.mxs'))
  .sort();

/** Material JSON as stored in an archive. */
function storedMaterials(archive: Uint8Array): Array<Record<string, any>> {
  const file = unzipSync(archive)['materials/material.json'];
  return JSON.parse(strFromU8(file as Uint8Array)).materials;
}

const expectedCounts: Record<string, { materials: number; settings: number }> =
  {
    'walnut-ai-matrix-uv.mxs': { materials: 1, settings: 5 },
    'linen-co2-cut.mxs': { materials: 1, settings: 3 },
    'acrylic-three-materials.mxs': { materials: 3, settings: 8 },
    'keychain-bitmap-uv.mxs': { materials: 2, settings: 7 },
    'four-materials-red-laser.mxs': { materials: 4, settings: 18 },
    'black-acrylic-uv-co2-score.mxs': { materials: 1, settings: 4 },
    'tumbler-co2-rotary.mxs': { materials: 1, settings: 2 },
  };

describe('fixtures', () => {
  it('fixtures_directory_hasAllSamples', () => {
    expect(fixtureNames).toEqual(Object.keys(expectedCounts).sort());
  });
});

describe.each(fixtureNames)('%s', (name) => {
  const original = new Uint8Array(
    readFileSync(new URL(name, fixtureDirectory))
  );

  it('readMxs_fixture_returnsExpectedCounts', () => {
    const result = readMxs(original);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const expected = expectedCounts[name];
    expect(result.value.materials).toHaveLength(expected?.materials ?? -1);
    const settings = result.value.materials.flatMap((m) => m.settings);
    expect(settings).toHaveLength(expected?.settings ?? -1);
    expect(result.value.warnings).toEqual([]);
  });

  it('writeMxs_readFixture_rewritesIdenticalMaterialJson', () => {
    const first = readMxs(original);
    if (!first.ok) throw new Error(first.error);
    const written = writeMxs(first.value.materials, {
      studioVersion: first.value.manifest.studioVersion,
      minStudioVersion: first.value.manifest.minStudioVersion,
    });
    expect(written.ok).toBe(true);
    if (!written.ok) return;
    expect(storedMaterials(written.value)).toEqual(storedMaterials(original));
  });

  it('writeMxs_readFixture_keepsImagesAndManifestIds', () => {
    const first = readMxs(original);
    if (!first.ok) throw new Error(first.error);
    const written = writeMxs(first.value.materials);
    if (!written.ok) throw new Error(written.error);
    const second = readMxs(written.value);
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.value.materials).toEqual(first.value.materials);
    expect(second.value.manifest.exportSource[0]?.snapshot).toEqual(
      first.value.manifest.exportSource[0]?.snapshot
    );
    expect(Object.keys(unzipSync(written.value)).sort()).toEqual(
      Object.keys(unzipSync(original)).sort()
    );
  });
});
