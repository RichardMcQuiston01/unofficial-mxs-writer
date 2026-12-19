/**
 * Result of an operation that can fail. Callers check `ok` before using
 * `value`; this package does not throw for expected failures.
 */
export type MxsResult<T> =
  { ok: true; value: T } | { ok: false; error: string };

/** Processing types seen in xTool Studio exports. */
export const PROCESSING_TYPES = {
  /** Vector cut ("Cut" in xTool Studio). */
  CUT: 'VECTOR_CUTTING',
  /** Vector line engraving ("Score" in xTool Studio). */
  SCORE: 'VECTOR_ENGRAVING',
  /** Filled vector engraving ("Engrave" in xTool Studio). */
  ENGRAVE: 'FILL_VECTOR_ENGRAVING',
  /** Bitmap / photo engraving. */
  PHOTO: 'BITMAP_ENGRAVING',
} as const;

/** One of the processing type codes this package knows about. */
export type KnownProcessingTypeCode =
  (typeof PROCESSING_TYPES)[keyof typeof PROCESSING_TYPES];

/**
 * Laser parameters stored in a setting's `rawData`.
 *
 * Which keys exist depends on the machine and the processing type, and
 * xTool Studio accepts partial objects, so every key is optional. Keys this
 * package does not know about are kept as they are.
 */
export interface MxsRawData {
  /** Power, 0-100. */
  power?: number;
  /** Speed in mm/s. */
  speed?: number;
  /** Number of passes. */
  repeat?: number;
  /** Pulse frequency (UV lasers). */
  frequency?: number;
  /** Air assist level (CO2 lasers). */
  airPump?: number;
  /** Light source name stored by some machines, such as "red". */
  processingLightSource?: string;
  defocus?: boolean;
  defocus_distance?: number;
  enableKerf?: boolean;
  kerfDistance?: number;

  // Vector cutting.
  breakPointCount?: number;
  breakPointDistance?: number;
  breakPointGenMode?: string;
  breakPointMode?: string;
  breakPointPower?: number;
  breakPointSize?: number;
  enableBreakPoint?: boolean;
  cuttingDrop?: boolean;
  cuttingDropValue?: number;
  firstCuttingDropValue?: number;
  descentIntervalDescent?: number;
  descentPerStep?: number;
  sinkingMethod?: string;
  enableOverCut?: boolean;
  overCutDistance?: number;
  wobbleEnable?: boolean;
  wobbleDiameter?: number;
  wobbleSpacing?: number;

  // Fill and bitmap engraving.
  angleType?: number;
  scanAngle?: number;
  crossAngle?: boolean;
  density?: number;
  dpi?: number;
  dotDuration?: number;
  delayPerLine?: number;
  enableDelayPerLine?: boolean;
  dwellTime?: number;
  enableDwellTime?: boolean;
  fill_type?: string;
  offset_fill_direction?: string;
  bitmapEngraveMode?: string;
  bitmapMode?: string;
  bitmapScanMode?: string;
  powerMinMaxRange?: [number, number];
  notResize?: boolean;
  imageCorrection?: boolean;
  needGapNumDensity?: boolean;
  outlineTrace?: boolean;
  ramp?: boolean;
  ramp_length?: number;
  ramp_min_power?: number;
  ramp_outer_edge?: boolean;

  /** Keys this package does not know about. */
  [key: string]: unknown;
}

/** The `xcsFile` block of a setting (holds the AI test-matrix, if any). */
export interface MxsXcsFile {
  name?: string;
  url?: string;
  size?: number;
  selectCanvasId?: string | null;
  cloudProjectId?: string;
  /** Test-matrix grid, only on settings whose source is `ai_matrix`. */
  matrixInfo?: unknown;
  extra?: unknown;
  [key: string]: unknown;
}

/**
 * One saved setting inside a material, such as "Cut" or "Engrave".
 *
 * Only `name`, `deviceCode`, `processingTypeCode` and `rawData` are needed
 * when writing; everything else is filled in (see `writeMxs`).
 */
export interface MxsSetting {
  /** Unique ID. Generated when missing. */
  id?: number;
  /** Unix time in seconds. */
  createdAt?: number;
  /** Unix time in seconds. */
  updatedAt?: number;
  name: string;
  /** Machine code such as `ZY013`. See `DEVICE_PROFILES`. */
  deviceCode: string;
  laserPowerCode?: string;
  /** `uv`, `co2`, `red`, and so on. */
  laserSourceCode?: string;
  processingModeCode?: string;
  /** A `PROCESSING_TYPES` value, or another code from a newer Studio. */
  processingTypeCode: string;
  /**
   * Path of the effect image inside the archive. Set by the writer when
   * `effectData` is given; empty otherwise.
   */
  effectImage?: string;
  xcsFile?: MxsXcsFile;
  power?: number;
  speed?: number;
  repeat?: number;
  density?: number;
  bitmapModeCode?: string;
  dpi?: number;
  dotTime?: number;
  processHead?: string;
  cutPressure?: number;
  cutValue?: number;
  colorDensity?: number;
  brushValue?: number;
  /** The real laser parameters. */
  rawData: MxsRawData;
  /** `editor` for hand-made settings, `ai_matrix` for AI test results. */
  source?: string;
  isDefault?: boolean;
  relatedId?: number;
  localParaId?: string;
  rotaryAttachmentType?: string;
  matrixInfo?: unknown;
  /** WebP bytes of the effect image. Not part of the JSON. */
  effectData?: Uint8Array;
  [key: string]: unknown;
}

/** A material and its saved settings. */
export interface MxsMaterial {
  /** Unique ID. Generated when missing. */
  materialId?: number;
  localMaterialId?: string;
  /** Unix time in seconds. */
  createdAt?: number;
  /** Unix time in seconds. */
  updatedAt?: number;
  name: string;
  /**
   * Path of the cover image inside the archive. Set by the writer when
   * `coverData` is given; empty otherwise.
   */
  image?: string;
  category?: string;
  annotations?: unknown;
  customCategory?: string;
  /** Thickness in mm. */
  thickness?: number | null;
  /** Warning codes such as `FLAMMABLE`. Free text is allowed. */
  precautionCodes?: string[] | null;
  recordId?: number;
  channel?: string;
  /** ID of the matching material in xTool's library, or 0 for custom. */
  relatedXtoolId?: number;
  color?: string;
  brandSupplier?: string;
  saleUrl?: string;
  remark?: string;
  settings: MxsSetting[];
  /** WebP bytes of the cover image. Not part of the JSON. */
  coverData?: Uint8Array;
  [key: string]: unknown;
}

/** The `manifest.json` file of an MXS archive. */
export interface MxsManifest {
  formatVersion: number;
  minStudioVersion: string;
  studioVersion: string;
  /** Unix time in milliseconds. */
  exportedAt: number;
  exportSource: Array<{
    type: string;
    dir: string;
    entry: string;
    snapshot: Array<{ materialId: string }>;
  }>;
}

/** What `readMxs` returns. */
export interface MxsFile {
  manifest: MxsManifest;
  /** Value of `_exportedFrom` in `material.json`, if present. */
  exportedFrom: string | undefined;
  /** Value of `_exportedAt` in `material.json` (seconds), if present. */
  exportedAt: number | undefined;
  materials: MxsMaterial[];
  /** Things that look unusual but did not stop the read. */
  warnings: string[];
}

/** Options for `writeMxs`. */
export interface WriteMxsOptions {
  /** Studio version to record. Default `1.10.15`. */
  studioVersion?: string;
  /** Oldest Studio version that can open the file. Default `1.10.15`. */
  minStudioVersion?: string;
  /** Value for `_exportedFrom`. Default `atomm`, as Studio writes it. */
  exportedFrom?: string;
  /** Time used for the export and for new IDs and timestamps. */
  now?: Date;
}
