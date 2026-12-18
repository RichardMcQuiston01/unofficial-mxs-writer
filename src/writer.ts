import { strToU8, zipSync } from 'fflate';
import { DEVICE_PROFILES } from './devices';
import { generateUniqueId } from './ids';
import { isWebp } from './image';
import type {
  MxsManifest,
  MxsMaterial,
  MxsRawData,
  MxsResult,
  MxsSetting,
  WriteMxsOptions,
} from './types';

const DEFAULT_STUDIO_VERSION = '1.10.15';
const MATERIAL_DIR = 'materials';
const MATERIAL_ENTRY = 'material.json';

type JsonObject = Record<string, unknown>;

/** Mutable state shared while building one archive. */
interface BuildContext {
  nowSeconds: number;
  usedIds: Set<number>;
  /** Archive path to bytes, for the image files. */
  files: Record<string, Uint8Array>;
}

/**
 * Writes materials and their settings to an `.mxs` archive that xTool
 * Studio can import.
 *
 * Missing IDs and timestamps are generated. Every other field you leave out
 * gets the value Studio writes for a new item. `rawData` is written exactly
 * as given. Use `createSetting` to start from Studio's defaults.
 *
 * @param materials Materials to export. At least one is needed.
 * @returns The ZIP bytes, or a description of what is wrong with the input.
 */
export function writeMxs(
  materials: MxsMaterial[],
  options: WriteMxsOptions = {}
): MxsResult<Uint8Array> {
  if (materials.length === 0) {
    return { ok: false, error: 'writeMxs needs at least one material.' };
  }

  const now = options.now ?? new Date();
  const context: BuildContext = {
    nowSeconds: Math.floor(now.getTime() / 1000),
    usedIds: new Set<number>(),
    files: {},
  };

  const reserved = reserveGivenIds(materials, context.usedIds);
  if (!reserved.ok) {
    return reserved;
  }

  const builtMaterials: JsonObject[] = [];
  for (const material of materials) {
    const built = buildMaterial(material, context);
    if (!built.ok) {
      return built;
    }
    builtMaterials.push(built.value);
  }

  const manifest: MxsManifest = {
    formatVersion: 1,
    minStudioVersion: options.minStudioVersion ?? DEFAULT_STUDIO_VERSION,
    studioVersion: options.studioVersion ?? DEFAULT_STUDIO_VERSION,
    exportedAt: now.getTime(),
    exportSource: [
      {
        type: 'material',
        dir: MATERIAL_DIR,
        entry: MATERIAL_ENTRY,
        snapshot: builtMaterials.map((material) => ({
          materialId: String(material['materialId']),
        })),
      },
    ],
  };
  const materialFile = {
    _exportedFrom: options.exportedFrom ?? 'atomm',
    _exportedAt: context.nowSeconds,
    materials: builtMaterials,
  };

  try {
    const bytes = zipSync({
      'manifest.json': strToU8(JSON.stringify(manifest)),
      [`${MATERIAL_DIR}/${MATERIAL_ENTRY}`]: strToU8(
        JSON.stringify(materialFile)
      ),
      ...context.files,
    });
    return { ok: true, value: bytes };
  } catch (error) {
    return {
      ok: false,
      error: `Could not build the ZIP archive: ${describeError(error)}`,
    };
  }
}

/** Checks the IDs the caller supplied and marks them as taken. */
function reserveGivenIds(
  materials: MxsMaterial[],
  usedIds: Set<number>
): MxsResult<true> {
  const reserve = (id: number | undefined, label: string): MxsResult<true> => {
    if (id === undefined) {
      return { ok: true, value: true };
    }
    if (!Number.isSafeInteger(id) || id <= 0) {
      return {
        ok: false,
        error: `${label} has an invalid id ${String(id)}. Use a positive whole number below 2^53.`,
      };
    }
    if (usedIds.has(id)) {
      return { ok: false, error: `${label} reuses the id ${id}.` };
    }
    usedIds.add(id);
    return { ok: true, value: true };
  };

  for (const material of materials) {
    const materialResult = reserve(
      material.materialId,
      `Material "${material.name}"`
    );
    if (!materialResult.ok) {
      return materialResult;
    }
    for (const setting of material.settings ?? []) {
      const settingResult = reserve(
        setting.id,
        `Setting "${setting.name}" in material "${material.name}"`
      );
      if (!settingResult.ok) {
        return settingResult;
      }
    }
  }
  return { ok: true, value: true };
}

/** Builds the JSON object for one material and stores its images. */
function buildMaterial(
  material: MxsMaterial,
  context: BuildContext
): MxsResult<JsonObject> {
  if (typeof material.name !== 'string' || material.name.trim() === '') {
    return { ok: false, error: 'Every material needs a non-empty name.' };
  }
  if (!Array.isArray(material.settings)) {
    return {
      ok: false,
      error: `Material "${material.name}" needs a settings array (it can be empty).`,
    };
  }

  const { settings, coverData, ...rest } = material;
  const materialId = material.materialId ?? generateUniqueId(context.usedIds);

  let image = '';
  if (coverData !== undefined) {
    if (!isWebp(coverData)) {
      return {
        ok: false,
        error: `The cover image for material "${material.name}" is not a WebP file. xTool Studio expects WebP.`,
      };
    }
    image = `images/${materialId}/cover.webp`;
    context.files[`${MATERIAL_DIR}/${image}`] = coverData;
  }

  const paraSettings: JsonObject[] = [];
  for (const setting of settings) {
    const built = buildSetting(setting, material.name, materialId, context);
    if (!built.ok) {
      return built;
    }
    paraSettings.push(built.value);
  }

  const json: JsonObject = {
    materialId,
    localMaterialId: '',
    createdAt: context.nowSeconds,
    updatedAt: context.nowSeconds,
    name: '',
    image,
    category: '',
    annotations: null,
    customCategory: '',
    thickness: null,
    paraSettings,
    precautionCodes: null,
    recordId: 0,
    channel: 'user',
    relatedXtoolId: 0,
    color: '',
    brandSupplier: '',
    saleUrl: '',
    remark: '',
    ...withoutUndefined(rest),
  };
  // Computed values win over anything carried in from a read file.
  json['materialId'] = materialId;
  json['image'] = image;
  json['paraSettings'] = paraSettings;
  return { ok: true, value: json };
}

/** Builds the JSON object for one setting and stores its effect image. */
function buildSetting(
  setting: MxsSetting,
  materialName: string,
  materialId: number,
  context: BuildContext
): MxsResult<JsonObject> {
  const label = `Setting "${setting.name}" in material "${materialName}"`;
  if (typeof setting.name !== 'string' || setting.name.trim() === '') {
    return {
      ok: false,
      error: `A setting in material "${materialName}" has no name.`,
    };
  }
  if (!setting.deviceCode || !setting.processingTypeCode) {
    return {
      ok: false,
      error: `${label} needs deviceCode and processingTypeCode.`,
    };
  }
  if (typeof setting.rawData !== 'object' || setting.rawData === null) {
    return { ok: false, error: `${label} needs a rawData object.` };
  }
  const rawData: MxsRawData = setting.rawData;
  for (const key of ['power', 'speed', 'repeat'] as const) {
    if (typeof rawData[key] !== 'number' || !Number.isFinite(rawData[key])) {
      return {
        ok: false,
        error: `${label}: rawData.${key} must be a finite number.`,
      };
    }
  }

  const profile = DEVICE_PROFILES[setting.deviceCode];
  const laserSourceCode = setting.laserSourceCode ?? profile?.laserSourceCode;
  const laserPowerCode = setting.laserPowerCode ?? profile?.laserPowerCode;
  if (laserSourceCode === undefined || laserPowerCode === undefined) {
    return {
      ok: false,
      error:
        `${label} uses unknown device "${setting.deviceCode}". ` +
        'Set laserSourceCode and laserPowerCode on the setting.',
    };
  }

  const id = setting.id ?? generateUniqueId(context.usedIds);

  let effectImage = '';
  if (setting.effectData !== undefined) {
    if (!isWebp(setting.effectData)) {
      return {
        ok: false,
        error: `The effect image for ${label.toLowerCase()} is not a WebP file.`,
      };
    }
    effectImage = `images/${materialId}/${id}/effect.webp`;
    context.files[`${MATERIAL_DIR}/${effectImage}`] = setting.effectData;
  }

  const topLevel = profile?.mirrorTopLevel
    ? {
        power: rawData.power,
        speed: rawData.speed,
        repeat: rawData.repeat,
        density: rawData.density ?? 0,
        dpi: rawData.dpi ?? 0,
        dotTime: rawData.dotDuration ?? 0,
      }
    : { power: 0, speed: 0, repeat: 0, density: 0, dpi: 0, dotTime: 0 };

  const { effectData: _effectData, ...rest } = setting;
  const json: JsonObject = {
    id,
    createdAt: context.nowSeconds,
    updatedAt: context.nowSeconds,
    name: '',
    deviceCode: '',
    laserPowerCode,
    laserSourceCode,
    processingModeCode: 'LASER_PLANE',
    processingTypeCode: '',
    effectImage,
    xcsFile: {},
    power: topLevel.power,
    speed: topLevel.speed,
    repeat: topLevel.repeat,
    density: topLevel.density,
    bitmapModeCode: '',
    dpi: topLevel.dpi,
    dotTime: topLevel.dotTime,
    processHead: 'LASER',
    cutPressure: 0,
    cutValue: 0,
    colorDensity: 0,
    brushValue: 0,
    rawData,
    source: 'editor',
    isDefault: false,
    relatedId: 0,
    localParaId: '',
    rotaryAttachmentType: '',
    matrixInfo: null,
    ...withoutUndefined(rest),
  };
  // Computed values win over anything carried in from a read file.
  json['id'] = id;
  json['laserPowerCode'] = laserPowerCode;
  json['laserSourceCode'] = laserSourceCode;
  json['effectImage'] = effectImage;
  json['xcsFile'] = {
    name: '',
    url: '',
    size: 0,
    selectCanvasId: null,
    cloudProjectId: '',
    matrixInfo: null,
    extra: null,
    ...setting.xcsFile,
  };
  return { ok: true, value: json };
}

/** Returns a copy of `object` without keys whose value is `undefined`. */
function withoutUndefined(object: JsonObject): JsonObject {
  return Object.fromEntries(
    Object.entries(object).filter(([, value]) => value !== undefined)
  );
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
