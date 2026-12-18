import { describe, expect, it } from 'vitest';
import { readMxs } from './reader';
import { fakeWebp, makeZip } from './test-helpers';

const validManifest = JSON.stringify({
  formatVersion: 1,
  minStudioVersion: '1.10.15',
  studioVersion: '1.10.15',
  exportedAt: 1,
  exportSource: [
    {
      type: 'material',
      dir: 'materials',
      entry: 'material.json',
      snapshot: [{ materialId: '1' }],
    },
  ],
});

const validSetting = {
  name: 'Cut',
  deviceCode: 'ZY013',
  processingTypeCode: 'VECTOR_CUTTING',
  effectImage: 'images/1/2/effect.webp',
  rawData: { power: 1, speed: 2, repeat: 3 },
};

function materialJson(material: Record<string, unknown>): string {
  return JSON.stringify({
    _exportedFrom: 'atomm',
    _exportedAt: 5,
    materials: [material],
  });
}

describe('readMxs', () => {
  it('readMxs_notAZip_returnsError', () => {
    const result = readMxs(new Uint8Array([1, 2, 3, 4]));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('not a readable ZIP');
  });

  it('readMxs_missingManifest_returnsError', () => {
    const result = readMxs(makeZip({ 'other.txt': 'x' }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('no manifest.json');
  });

  it('readMxs_badMaterialJson_returnsError', () => {
    const result = readMxs(
      makeZip({
        'manifest.json': validManifest,
        'materials/material.json': '{',
      })
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('not valid JSON');
  });

  it('readMxs_settingWithoutRawData_returnsError', () => {
    const material = {
      materialId: 1,
      name: 'M',
      image: '',
      paraSettings: [{ ...validSetting, rawData: undefined }],
    };
    const result = readMxs(
      makeZip({
        'manifest.json': validManifest,
        'materials/material.json': materialJson(material),
      })
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('no rawData');
  });

  it('readMxs_validArchive_attachesImagesAndKeepsUnknownKeys', () => {
    const material = {
      materialId: 1,
      name: 'M',
      image: 'images/1/cover.webp',
      futureField: 'kept',
      paraSettings: [validSetting],
    };
    const result = readMxs(
      makeZip({
        'manifest.json': validManifest,
        'materials/material.json': materialJson(material),
        'materials/images/1/cover.webp': fakeWebp(1),
        'materials/images/1/2/effect.webp': fakeWebp(2),
      })
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const [read] = result.value.materials;
    expect(read?.futureField).toBe('kept');
    expect(read?.coverData).toEqual(fakeWebp(1));
    expect(read?.settings[0]?.effectData).toEqual(fakeWebp(2));
    expect(result.value.exportedFrom).toBe('atomm');
    expect(result.value.exportedAt).toBe(5);
    expect(result.value.warnings).toEqual([]);
  });

  it('readMxs_missingImage_warnsAndContinues', () => {
    const material = {
      materialId: 1,
      name: 'M',
      image: 'images/1/cover.webp',
      paraSettings: [],
    };
    const result = readMxs(
      makeZip({
        'manifest.json': validManifest,
        'materials/material.json': materialJson(material),
      })
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.materials[0]?.coverData).toBeUndefined();
    expect(result.value.warnings.join(' ')).toContain('not in the archive');
  });

  it('readMxs_newerFormatVersion_warns', () => {
    const manifest = JSON.stringify({
      ...JSON.parse(validManifest),
      formatVersion: 2,
    });
    const result = readMxs(
      makeZip({
        'manifest.json': manifest,
        'materials/material.json': materialJson({
          materialId: 1,
          name: 'M',
          paraSettings: [],
        }),
      })
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.warnings.join(' ')).toContain('formatVersion 2');
  });
});
