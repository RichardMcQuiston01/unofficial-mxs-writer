import { strFromU8, unzipSync } from 'fflate';
import type {
  MxsFile,
  MxsManifest,
  MxsMaterial,
  MxsResult,
  MxsSetting,
} from './types';

const SUPPORTED_FORMAT_VERSION = 1;

type JsonObject = Record<string, unknown>;

/** Where one material file lives inside the archive. */
interface MaterialSource {
  dir: string;
  entry: string;
}

/**
 * Reads an `.mxs` archive made by xTool Studio.
 *
 * Fields are returned as stored, including ones this package does not know
 * about, so the result can be passed to `writeMxs` without losing data.
 * Image files become `coverData` and `effectData`.
 *
 * @param data The bytes of the `.mxs` file.
 * @returns The parsed file, or a description of why it could not be read.
 */
export function readMxs(data: Uint8Array): MxsResult<MxsFile> {
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(data);
  } catch (error) {
    return {
      ok: false,
      error: `This is not a readable ZIP archive: ${describeError(error)}`,
    };
  }

  const warnings: string[] = [];

  const manifestResult = readJson(entries, 'manifest.json');
  if (!manifestResult.ok) {
    return manifestResult;
  }
  if (!isRecord(manifestResult.value)) {
    return { ok: false, error: 'manifest.json is not a JSON object.' };
  }
  const manifest = manifestResult.value as unknown as MxsManifest;
  if (manifest.formatVersion !== SUPPORTED_FORMAT_VERSION) {
    warnings.push(
      `manifest.json has formatVersion ${String(manifest.formatVersion)}; ` +
        `this package was written for ${SUPPORTED_FORMAT_VERSION}.`
    );
  }

  const materials: MxsMaterial[] = [];
  let exportedFrom: string | undefined;
  let exportedAt: number | undefined;
  for (const source of findMaterialSources(manifest)) {
    const path = `${source.dir}/${source.entry}`;
    const fileResult = readJson(entries, path);
    if (!fileResult.ok) {
      return fileResult;
    }
    const file = fileResult.value;
    if (!isRecord(file) || !Array.isArray(file['materials'])) {
      return {
        ok: false,
        error: `${path} has no "materials" array.`,
      };
    }
    if (typeof file['_exportedFrom'] === 'string') {
      exportedFrom ??= file['_exportedFrom'];
    }
    if (typeof file['_exportedAt'] === 'number') {
      exportedAt ??= file['_exportedAt'];
    }
    for (const [index, rawMaterial] of file['materials'].entries()) {
      const parsed = parseMaterial(
        rawMaterial,
        `${path} materials[${index}]`,
        source.dir,
        entries,
        warnings
      );
      if (!parsed.ok) {
        return parsed;
      }
      materials.push(parsed.value);
    }
  }

  const snapshotCount = (manifest.exportSource ?? []).reduce(
    (total, source) => total + (source.snapshot?.length ?? 0),
    0
  );
  if (snapshotCount !== materials.length) {
    warnings.push(
      `manifest.json lists ${snapshotCount} materials but the file holds ${materials.length}.`
    );
  }

  return {
    ok: true,
    value: { manifest, exportedFrom, exportedAt, materials, warnings },
  };
}

/** Lists the material files named by the manifest, with a safe fallback. */
function findMaterialSources(manifest: MxsManifest): MaterialSource[] {
  const sources = Array.isArray(manifest.exportSource)
    ? manifest.exportSource
        .filter((source) => source.type === 'material')
        .map((source) => ({ dir: source.dir, entry: source.entry }))
    : [];
  return sources.length > 0
    ? sources
    : [{ dir: 'materials', entry: 'material.json' }];
}

function readJson(
  entries: Record<string, Uint8Array>,
  path: string
): MxsResult<unknown> {
  const bytes = entries[path];
  if (bytes === undefined) {
    return {
      ok: false,
      error: `The archive has no ${path}. Is this an xTool Studio .mxs file?`,
    };
  }
  try {
    return { ok: true, value: JSON.parse(strFromU8(bytes)) };
  } catch (error) {
    return {
      ok: false,
      error: `${path} is not valid JSON: ${describeError(error)}`,
    };
  }
}

function parseMaterial(
  raw: unknown,
  label: string,
  dir: string,
  entries: Record<string, Uint8Array>,
  warnings: string[]
): MxsResult<MxsMaterial> {
  if (!isRecord(raw)) {
    return { ok: false, error: `${label} is not an object.` };
  }
  if (typeof raw['name'] !== 'string') {
    return { ok: false, error: `${label} has no name.` };
  }
  const { paraSettings, ...rest } = raw;
  if (paraSettings !== undefined && !Array.isArray(paraSettings)) {
    return {
      ok: false,
      error: `${label} has a paraSettings that is not an array.`,
    };
  }

  const settings: MxsSetting[] = [];
  for (const [index, rawSetting] of (paraSettings ?? []).entries()) {
    const parsed = parseSetting(
      rawSetting,
      `${label} paraSettings[${index}]`,
      dir,
      entries,
      warnings
    );
    if (!parsed.ok) {
      return parsed;
    }
    settings.push(parsed.value);
  }

  const material = { ...rest, settings } as MxsMaterial;
  const coverData = loadImage(
    rest['image'],
    `Cover image of "${raw['name']}"`,
    dir,
    entries,
    warnings
  );
  if (coverData !== undefined) {
    material.coverData = coverData;
  }
  return { ok: true, value: material };
}

function parseSetting(
  raw: unknown,
  label: string,
  dir: string,
  entries: Record<string, Uint8Array>,
  warnings: string[]
): MxsResult<MxsSetting> {
  if (!isRecord(raw)) {
    return { ok: false, error: `${label} is not an object.` };
  }
  for (const key of ['name', 'deviceCode', 'processingTypeCode']) {
    if (typeof raw[key] !== 'string') {
      return { ok: false, error: `${label} has no ${key}.` };
    }
  }
  if (!isRecord(raw['rawData'])) {
    return { ok: false, error: `${label} has no rawData object.` };
  }

  const setting = { ...raw } as MxsSetting;
  const effectData = loadImage(
    raw['effectImage'],
    `Effect image of setting "${String(raw['name'])}"`,
    dir,
    entries,
    warnings
  );
  if (effectData !== undefined) {
    setting.effectData = effectData;
  }
  return { ok: true, value: setting };
}

/** Finds an image by its stored path. Warns when the file is missing. */
function loadImage(
  path: unknown,
  label: string,
  dir: string,
  entries: Record<string, Uint8Array>,
  warnings: string[]
): Uint8Array | undefined {
  if (typeof path !== 'string' || path === '') {
    return undefined;
  }
  const bytes = entries[`${dir}/${path}`];
  if (bytes === undefined) {
    warnings.push(`${label} points to ${path}, which is not in the archive.`);
  }
  return bytes;
}

function isRecord(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
