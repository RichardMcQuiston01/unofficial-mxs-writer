import { describe, expect, it } from 'vitest';
import { createSetting } from './settings';
import { PROCESSING_TYPES } from './types';

describe('createSetting', () => {
  it('createSetting_uvCut_usesProfileCodesAndDefaults', () => {
    const result = createSetting({
      name: 'Cut',
      deviceCode: 'GS009-CLASS-4',
      processingTypeCode: PROCESSING_TYPES.CUT,
      power: 100,
      speed: 150,
      repeat: 30,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.laserSourceCode).toBe('uv');
    expect(result.value.laserPowerCode).toBe('5');
    expect(result.value.rawData).toMatchObject({
      power: 100,
      speed: 150,
      repeat: 30,
      frequency: 40,
      wobbleEnable: false,
    });
  });

  it('createSetting_callerRawData_overridesDefaults', () => {
    const result = createSetting({
      name: 'Engrave',
      deviceCode: 'ZY013',
      processingTypeCode: PROCESSING_TYPES.ENGRAVE,
      power: 45,
      speed: 400,
      rawData: { density: 300, airPump: 50 },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.rawData).toMatchObject({
      density: 300,
      airPump: 50,
      repeat: 1,
    });
  });

  it('createSetting_photo_setsPowerRangeFromPower', () => {
    const result = createSetting({
      name: 'Photo',
      deviceCode: 'GS009-CLASS-4',
      processingTypeCode: PROCESSING_TYPES.PHOTO,
      power: 80,
      speed: 80,
    });
    expect(result.ok && result.value.rawData.powerMinMaxRange).toEqual([1, 80]);
  });

  it('createSetting_unknownDevice_returnsError', () => {
    const result = createSetting({
      name: 'Cut',
      deviceCode: 'NOPE',
      processingTypeCode: PROCESSING_TYPES.CUT,
      power: 10,
      speed: 10,
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('Unknown device "NOPE"');
  });

  it('createSetting_unknownDeviceWithCodes_succeedsWithEmptyDefaults', () => {
    const result = createSetting({
      name: 'Cut',
      deviceCode: 'NEW-1',
      laserSourceCode: 'diode',
      laserPowerCode: '10',
      processingTypeCode: PROCESSING_TYPES.CUT,
      power: 10,
      speed: 20,
    });
    expect(result.ok && result.value.rawData).toEqual({
      power: 10,
      speed: 20,
      repeat: 1,
    });
  });

  it('createSetting_nanSpeed_returnsError', () => {
    const result = createSetting({
      name: 'Cut',
      deviceCode: 'ZY013',
      processingTypeCode: PROCESSING_TYPES.CUT,
      power: 10,
      speed: Number.NaN,
    });
    expect(result.ok).toBe(false);
  });

  it('createSetting_co2Score_usesAirPumpAndDefocusDefaults', () => {
    const result = createSetting({
      name: 'Score',
      deviceCode: 'ZY013',
      processingTypeCode: 'VECTOR_ENGRAVING',
      power: 10,
      speed: 200,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.rawData).toMatchObject({
      airPump: 25,
      defocus_distance: 8,
      power: 10,
      speed: 200,
      repeat: 1,
    });
  });

  it('createSetting_rotary_writesCylinderMode', () => {
    const rotary = createSetting({
      name: 'Score',
      deviceCode: 'ZY013',
      processingTypeCode: 'VECTOR_ENGRAVING',
      power: 20,
      speed: 25,
      processingMode: 'rotary',
    });
    const flat = createSetting({
      name: 'Score',
      deviceCode: 'ZY013',
      processingTypeCode: 'VECTOR_ENGRAVING',
      power: 20,
      speed: 25,
    });
    expect(rotary.ok && rotary.value.processingModeCode).toBe('LASER_CYLINDER');
    expect(flat.ok && flat.value.processingModeCode).toBe('LASER_PLANE');
  });
});
