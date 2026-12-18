import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { readMxs } from './reader';
import { createSetting } from './settings';
import { fakeWebp } from './test-helpers';
import { PROCESSING_TYPES } from './types';
import type { MxsMaterial, MxsSetting } from './types';
import { writeMxs } from './writer';

const fixedNow = new Date('2026-12-18T12:00:00Z');

function makeSetting(overrides: Partial<MxsSetting> = {}): MxsSetting {
  const result = createSetting({
    name: 'Cut',
    deviceCode: 'ZY013',
    processingTypeCode: PROCESSING_TYPES.CUT,
    power: 90,
    speed: 14,
    repeat: 1,
  });
  if (!result.ok) {
    throw new Error(result.error);
  }
  return { ...result.value, ...overrides };
}

function makeMaterial(overrides: Partial<MxsMaterial> = {}): MxsMaterial {
  return {
    name: 'Test Wood',
    thickness: 3,
    settings: [makeSetting()],
    ...overrides,
  };
}

describe('writeMxs', () => {
  it('writeMxs_noMaterials_returnsError', () => {
    const result = writeMxs([]);
    expect(result.ok).toBe(false);
  });

  it('writeMxs_newMaterial_generatesIdsAndTimestamps', () => {
    const result = writeMxs([makeMaterial()], { now: fixedNow });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const files = unzipSync(result.value);
    expect(Object.keys(files)).toEqual([
      'manifest.json',
      'materials/material.json',
    ]);
    const manifest = JSON.parse(
      strFromU8(files['manifest.json'] as Uint8Array)
    );
    const materialFile = JSON.parse(
      strFromU8(files['materials/material.json'] as Uint8Array)
    );
    const [material] = materialFile.materials;
    expect(manifest.formatVersion).toBe(1);
    expect(manifest.exportedAt).toBe(fixedNow.getTime());
    expect(materialFile._exportedAt).toBe(
      Math.floor(fixedNow.getTime() / 1000)
    );
    expect(manifest.exportSource[0].snapshot).toEqual([
      { materialId: String(material.materialId) },
    ]);
    expect(Number.isSafeInteger(material.materialId)).toBe(true);
    expect(material.paraSettings[0].id).not.toBe(material.materialId);
    expect(material.paraSettings[0].laserSourceCode).toBe('co2');
    expect(material.paraSettings[0].processingModeCode).toBe('LASER_PLANE');
    expect(material.paraSettings[0].power).toBe(0);
    expect(material.image).toBe('');
  });

  it('writeMxs_withImages_storesThemUnderMaterialIds', () => {
    const material = makeMaterial({
      materialId: 111,
      coverData: fakeWebp(1),
      settings: [makeSetting({ id: 222, effectData: fakeWebp(2) })],
    });
    const result = writeMxs([material], { now: fixedNow });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const files = unzipSync(result.value);
    expect(files['materials/images/111/cover.webp']).toEqual(fakeWebp(1));
    expect(files['materials/images/111/222/effect.webp']).toEqual(fakeWebp(2));

    const read = readMxs(result.value);
    expect(read.ok && read.value.materials[0]?.image).toBe(
      'images/111/cover.webp'
    );
  });

  it('writeMxs_redLaser_mirrorsValuesIntoTopLevel', () => {
    const created = createSetting({
      name: 'Slate',
      deviceCode: 'GS006',
      processingTypeCode: PROCESSING_TYPES.ENGRAVE,
      power: 60,
      speed: 600,
    });
    if (!created.ok) throw new Error(created.error);
    const result = writeMxs([makeMaterial({ settings: [created.value] })]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const read = readMxs(result.value);
    const setting = read.ok ? read.value.materials[0]?.settings[0] : undefined;
    expect(setting).toMatchObject({
      power: 60,
      speed: 600,
      repeat: 1,
      density: 200,
      dpi: 500,
      dotTime: 100,
    });
  });

  it('writeMxs_uvLaser_keepsTopLevelAtZero', () => {
    const created = createSetting({
      name: 'Cut',
      deviceCode: 'GS009-CLASS-4',
      processingTypeCode: PROCESSING_TYPES.CUT,
      power: 100,
      speed: 150,
    });
    if (!created.ok) throw new Error(created.error);
    const result = writeMxs([makeMaterial({ settings: [created.value] })]);
    const read = result.ok ? readMxs(result.value) : result;
    expect(read.ok).toBe(true);
    if (!read.ok || !('materials' in read.value)) return;
    expect(read.value.materials[0]?.settings[0]).toMatchObject({
      power: 0,
      speed: 0,
      repeat: 0,
    });
  });

  it('writeMxs_blankName_returnsError', () => {
    const result = writeMxs([makeMaterial({ name: '  ' })]);
    expect(result.ok).toBe(false);
  });

  it('writeMxs_duplicateIds_returnsError', () => {
    const result = writeMxs([
      makeMaterial({ materialId: 5 }),
      makeMaterial({ materialId: 5 }),
    ]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('reuses the id 5');
  });

  it('writeMxs_settingReusesMaterialId_returnsError', () => {
    const result = writeMxs([
      makeMaterial({ materialId: 5, settings: [makeSetting({ id: 5 })] }),
    ]);
    expect(result.ok).toBe(false);
  });

  it('writeMxs_unknownDeviceWithoutCodes_returnsError', () => {
    const result = writeMxs([
      makeMaterial({
        settings: [
          makeSetting({
            deviceCode: 'NOPE',
            laserSourceCode: undefined,
            laserPowerCode: undefined,
          }),
        ],
      }),
    ]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('unknown device "NOPE"');
  });

  it('writeMxs_nonNumericSpeed_returnsError', () => {
    const setting = makeSetting();
    setting.rawData = {
      ...setting.rawData,
      speed: 'fast' as unknown as number,
    };
    const result = writeMxs([makeMaterial({ settings: [setting] })]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('rawData.speed');
  });

  it('writeMxs_coverNotWebp_returnsError', () => {
    const result = writeMxs([makeMaterial({ coverData: new Uint8Array(30) })]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('not a WebP');
  });

  it('writeMxs_unknownExtraKeys_arePassedThrough', () => {
    const material = makeMaterial({ futureField: { a: 1 } });
    const result = writeMxs([material]);
    const read = result.ok ? readMxs(result.value) : undefined;
    expect(read?.ok && read.value.materials[0]?.futureField).toEqual({ a: 1 });
  });

  it('writeMxs_studioVersionOption_isRecorded', () => {
    const result = writeMxs([makeMaterial()], { studioVersion: '2.0.0' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const manifest = JSON.parse(
      strFromU8(unzipSync(result.value)['manifest.json'] as Uint8Array)
    );
    expect(manifest.studioVersion).toBe('2.0.0');
    expect(manifest.minStudioVersion).toBe('1.10.15');
  });
});
