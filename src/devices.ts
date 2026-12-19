import { PROCESSING_TYPES } from './types';
import type { MxsRawData } from './types';

/** What this package knows about a machine, taken from real exports. */
export interface DeviceProfile {
  /** Value for `laserSourceCode`. */
  laserSourceCode: string;
  /** Value for `laserPowerCode`. */
  laserPowerCode: string;
  /**
   * True when Studio copies power, speed, repeat, density, dpi and dot time
   * into the top level of each setting (older machines). False when those
   * top-level fields are always 0 and only `rawData` is used.
   */
  mirrorTopLevel: boolean;
}

/**
 * Machines seen in sample exports. Any other `deviceCode` is accepted, but
 * the caller must then give `laserSourceCode` and `laserPowerCode`.
 */
export const DEVICE_PROFILES: Readonly<Record<string, DeviceProfile>> = {
  'GS009-CLASS-4': {
    laserSourceCode: 'uv',
    laserPowerCode: '5',
    mirrorTopLevel: false,
  },
  ZY013: {
    laserSourceCode: 'co2',
    laserPowerCode: '55',
    mirrorTopLevel: false,
  },
  GS006: { laserSourceCode: 'red', laserPowerCode: '5', mirrorTopLevel: true },
};

/**
 * Starting `rawData` for a laser source and processing type, copied from
 * settings Studio itself saved. Power, speed and repeat are not included.
 * Combinations never seen in a sample return an empty object.
 */
const DEFAULT_RAW_DATA: Readonly<Record<string, MxsRawData>> = {
  [`uv:${PROCESSING_TYPES.CUT}`]: {
    breakPointCount: 2,
    breakPointDistance: 100,
    breakPointGenMode: 'auto',
    breakPointMode: 'count',
    breakPointPower: 0,
    breakPointSize: 0.5,
    cuttingDrop: false,
    cuttingDropValue: 0.01,
    descentIntervalDescent: 1,
    descentPerStep: 0.01,
    enableBreakPoint: false,
    firstCuttingDropValue: 0.01,
    frequency: 40,
    sinkingMethod: 'one',
    wobbleDiameter: 0.05,
    wobbleEnable: false,
    wobbleSpacing: 0.015,
  },
  [`uv:${PROCESSING_TYPES.SCORE}`]: {
    defocus: false,
    defocus_distance: 1,
    enableKerf: false,
    frequency: 40,
    kerfDistance: 0,
  },
  [`uv:${PROCESSING_TYPES.ENGRAVE}`]: {
    angleType: 2,
    bitmapEngraveMode: 'normal',
    bitmapScanMode: 'zMode',
    crossAngle: false,
    defocus: false,
    defocus_distance: 1,
    delayPerLine: 0.3,
    density: 150,
    dotDuration: 100,
    dpi: 500,
    enableDelayPerLine: false,
    enableKerf: false,
    fill_type: 'regular',
    frequency: 40,
    imageCorrection: false,
    kerfDistance: 0,
    needGapNumDensity: true,
    offset_fill_direction: 'IN_TO_OUT',
    outlineTrace: false,
    ramp: false,
    ramp_length: 0.5,
    ramp_min_power: 1,
    ramp_outer_edge: false,
    scanAngle: 0,
  },
  [`uv:${PROCESSING_TYPES.PHOTO}`]: {
    angleType: 2,
    bitmapEngraveMode: 'dot',
    bitmapMode: 'Jarvis',
    bitmapScanMode: 'zMode',
    crossAngle: false,
    defocus: false,
    delayPerLine: 0.3,
    dotDuration: 900,
    dpi: 500,
    enableDelayPerLine: false,
    enableKerf: false,
    frequency: 150,
    imageCorrection: false,
    kerfDistance: 0,
    needGapNumDensity: true,
    notResize: true,
    outlineTrace: false,
    ramp: false,
    ramp_length: 0.5,
    ramp_min_power: 1,
    ramp_outer_edge: false,
    scanAngle: 0,
  },
  [`co2:${PROCESSING_TYPES.CUT}`]: {
    airPump: 100,
    breakPointCount: 2,
    breakPointDistance: 100,
    breakPointGenMode: 'auto',
    breakPointMode: 'count',
    breakPointPower: 0,
    breakPointSize: 0.5,
    cuttingDrop: false,
    cuttingDropValue: 1,
    defocus: false,
    descentIntervalDescent: 1,
    descentPerStep: 1,
    enableBreakPoint: false,
    enableKerf: false,
    enableOverCut: false,
    firstCuttingDropValue: 1,
    kerfDistance: 0,
    overCutDistance: 0.5,
    sinkingMethod: 'one',
  },
  [`co2:${PROCESSING_TYPES.SCORE}`]: {
    airPump: 25,
    defocus: false,
    defocus_distance: 8,
    enableKerf: false,
    kerfDistance: 0,
  },
  [`co2:${PROCESSING_TYPES.ENGRAVE}`]: {
    airPump: 25,
    angleType: 2,
    bitmapScanMode: 'zMode',
    crossAngle: false,
    defocus: false,
    defocus_distance: 8,
    density: 200,
    enableKerf: false,
    fill_type: 'regular',
    imageCorrection: false,
    kerfDistance: 0,
    offset_fill_direction: 'IN_TO_OUT',
    ramp: false,
    ramp_length: 0.5,
    ramp_min_power: 1,
    ramp_outer_edge: false,
    scanAngle: 0,
  },
  [`red:${PROCESSING_TYPES.ENGRAVE}`]: {
    angleType: 2,
    bitmapEngraveMode: 'normal',
    bitmapScanMode: 'zMode',
    crossAngle: false,
    density: 200,
    dotDuration: 100,
    dpi: 500,
    dwellTime: 0.3,
    enableDwellTime: false,
    outlineTrace: false,
    processingLightSource: 'red',
    scanAngle: 0,
  },
  [`red:${PROCESSING_TYPES.PHOTO}`]: {
    bitmapEngraveMode: 'dot',
    bitmapMode: 'Jarvis',
    bitmapScanMode: 'zMode',
    dotDuration: 225,
    dpi: 350,
    processingLightSource: 'red',
  },
};

/**
 * Returns a fresh copy of the starting `rawData` for a laser source and
 * processing type. Returns an empty object when no sample covered the pair.
 */
export function getDefaultRawData(
  laserSourceCode: string,
  processingTypeCode: string
): MxsRawData {
  const defaults = DEFAULT_RAW_DATA[`${laserSourceCode}:${processingTypeCode}`];
  return defaults === undefined ? {} : structuredClone(defaults);
}
