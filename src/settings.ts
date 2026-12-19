import { DEVICE_PROFILES, getDefaultRawData } from './devices';
import { PROCESSING_TYPES } from './types';
import type { MxsRawData, MxsResult, MxsSetting } from './types';

/** Options for `createSetting`. */
export interface CreateSettingOptions {
  /** Name shown in Studio, such as "Cut - 2 Pass". */
  name: string;
  /** Machine code such as `ZY013`. */
  deviceCode: string;
  /** A `PROCESSING_TYPES` value. */
  processingTypeCode: string;
  /** Power, 0-100. */
  power: number;
  /** Speed in mm/s. */
  speed: number;
  /** Number of passes. Default 1. */
  repeat?: number;
  /**
   * `plane` for flat work (default) or `rotary` for a rotary attachment.
   * Rotary is written as `LASER_CYLINDER`. Only seen on the CO2 `ZY013`.
   */
  processingMode?: 'plane' | 'rotary';
  /** Extra or overriding `rawData` keys. */
  rawData?: MxsRawData;
  /** Needed only for a `deviceCode` not listed in `DEVICE_PROFILES`. */
  laserSourceCode?: string;
  /** Needed only for a `deviceCode` not listed in `DEVICE_PROFILES`. */
  laserPowerCode?: string;
  /** WebP bytes for the effect image. */
  effectData?: Uint8Array;
}

/**
 * Builds a setting with the machine codes and the `rawData` defaults that
 * Studio uses for the machine and processing type, then applies your
 * values on top. IDs and timestamps are added later by `writeMxs`.
 */
export function createSetting(
  options: CreateSettingOptions
): MxsResult<MxsSetting> {
  const profile = DEVICE_PROFILES[options.deviceCode];
  const laserSourceCode = options.laserSourceCode ?? profile?.laserSourceCode;
  const laserPowerCode = options.laserPowerCode ?? profile?.laserPowerCode;
  if (laserSourceCode === undefined || laserPowerCode === undefined) {
    return {
      ok: false,
      error:
        `Unknown device "${options.deviceCode}" for setting "${options.name}". ` +
        'Pass laserSourceCode and laserPowerCode, or use one of: ' +
        `${Object.keys(DEVICE_PROFILES).join(', ')}.`,
    };
  }

  const repeat = options.repeat ?? 1;
  for (const [key, value] of [
    ['power', options.power],
    ['speed', options.speed],
    ['repeat', repeat],
  ] as const) {
    if (!Number.isFinite(value)) {
      return {
        ok: false,
        error: `Setting "${options.name}": ${key} must be a finite number, got ${String(value)}.`,
      };
    }
  }

  const rawData: MxsRawData = {
    ...getDefaultRawData(laserSourceCode, options.processingTypeCode),
    ...options.rawData,
    power: options.power,
    speed: options.speed,
    repeat,
  };
  if (
    options.processingTypeCode === PROCESSING_TYPES.PHOTO &&
    rawData.powerMinMaxRange === undefined
  ) {
    rawData.powerMinMaxRange = [1, options.power];
  }

  const setting: MxsSetting = {
    name: options.name,
    deviceCode: options.deviceCode,
    laserPowerCode,
    laserSourceCode,
    processingModeCode:
      options.processingMode === 'rotary' ? 'LASER_CYLINDER' : 'LASER_PLANE',
    processingTypeCode: options.processingTypeCode,
    rawData,
    source: 'editor',
  };
  if (options.effectData !== undefined) {
    setting.effectData = options.effectData;
  }
  return { ok: true, value: setting };
}
