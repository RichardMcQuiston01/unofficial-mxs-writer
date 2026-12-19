# @richardmcquiston01/unofficial-mxs-writer

- Author: [Richard McQuiston](mailto:richard.mcquiston01@gmail.com)
- Website: https://richardmcquiston.com/

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/P1V529Z7ZP)

## Table of Contents

| [Overview](#overview) | [Getting Started](#getting-started) | [Supported Machines](#supported-machines) | [Limits](#limits) | [Disclaimer](#disclaimer) | [Buy Me a Coffee](#buy-me-a-coffee) | [License](#license) | [Copyright](#copyright) |

## Overview

This package reads and writes MXS files. xTool Studio uses them to share material settings. An MXS file is a ZIP archive that holds JSON and image files.

Use it to build a material library in code. You can also read an existing library, change it, and write it back.

- Writes one or many materials in a single file.
- Reads files that Studio exported and keeps fields it does not know about.
- Covers cut, score, engrave, and photo (bitmap) settings.
- Works in Node.js and in browsers. A small Node helper reads and writes files on disk.

**This is an unofficial package. It is not made by xTool or connected to xTool.** See the [Disclaimer](#disclaimer).

**Studio import is not tested yet.** No one has confirmed that xTool Studio opens a file this package writes. Try a new file on a copy of your library first.

[Back to Top](#table-of-contents)

## Getting Started

### Prerequisites

Node.js 20 or newer.

### Installation

```bash
npm install @richardmcquiston01/unofficial-mxs-writer
```

### Usage

Every function returns a result. Check `ok` before you use `value`. When `ok` is false, `error` says what is wrong.

| Function                                       | What it does                                                                                     |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `createSetting`                                | Builds a setting with the codes and defaults for a machine and a processing type.                |
| `writeMxs`                                     | Turns materials into the bytes of an MXS file.                                                   |
| `readMxs`                                      | Reads the bytes of an MXS file into materials.                                                   |
| `readMxsFile`, `writeMxsFile`, `readImageFile` | Read and write files on disk. Import them from `@richardmcquiston01/unofficial-mxs-writer/node`. |

The processing types are `PROCESSING_TYPES.CUT`, `SCORE`, `ENGRAVE`, and `PHOTO`.

`writeMxs` fills in IDs, timestamps, and the fields Studio expects. It writes `rawData` exactly as you give it. A read file can be passed straight back to `writeMxs`, and nothing is lost.

### Examples

Write a material with one cut setting and a cover image:

```ts
import {
  createSetting,
  PROCESSING_TYPES,
} from '@richardmcquiston01/unofficial-mxs-writer';
import {
  readImageFile,
  writeMxsFile,
} from '@richardmcquiston01/unofficial-mxs-writer/node';

const cut = createSetting({
  name: 'Cut - 2 Pass',
  deviceCode: 'ZY013',
  processingTypeCode: PROCESSING_TYPES.CUT,
  power: 90,
  speed: 23,
  repeat: 2,
});
if (!cut.ok) {
  throw new Error(cut.error);
}

const cover = await readImageFile('./cover.webp');
if (!cover.ok) {
  throw new Error(cover.error);
}

const saved = await writeMxsFile('./birch.mxs', [
  {
    name: '1/8" (3mm) Birch Plywood',
    thickness: 3,
    coverData: cover.value,
    settings: [cut.value],
  },
]);
if (!saved.ok) {
  console.error(saved.error);
}
```

Read a file, change a speed, and write a copy:

```ts
import {
  readMxsFile,
  writeMxsFile,
} from '@richardmcquiston01/unofficial-mxs-writer/node';

const file = await readMxsFile('./materials.mxs');
if (!file.ok) {
  throw new Error(file.error);
}
file.value.warnings.forEach((warning) => console.warn(warning));

const [firstMaterial] = file.value.materials;
const [firstSetting] = firstMaterial?.settings ?? [];
if (firstSetting) {
  firstSetting.rawData.speed = 30;
}

await writeMxsFile('./materials-edited.mxs', file.value.materials, {
  studioVersion: file.value.manifest.studioVersion,
});
```

[Back to Top](#table-of-contents)

## Supported Machines

These machines appeared in the sample files used to build this package. The code is the `deviceCode` value.

| deviceCode      | Laser | Settings seen                                                                                                                       |
| --------------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `GS009-CLASS-4` | UV    | Cut, score, engrave, photo                                                                                                          |
| `ZY013`         | CO2   | Cut, score, engrave                                                                                                                 |
| `GS006`         | Red   | Engrave, photo. This older layout repeats power, speed, and repeat at the top level of each setting. The package does this for you. |

Other machines work too. Pass `laserSourceCode` and `laserPowerCode` to `createSetting`, or set them on the setting.

[Back to Top](#table-of-contents)

## Limits

- The format was worked out from sample exports made by xTool Studio 1.10.15 (format version 1). A newer Studio may add fields. The reader keeps unknown fields and warns when the format version is not 1.
- xTool Studio has not been shown to import a file this package writes. The tests rewrite seven real exports and get the same data back, but they cannot open a file in Studio. Try a new file on a copy of your library first. The [roadmap](./ROADMAP.md) tracks this check.
- Images must be WebP, which is what Studio stores. The package checks the file type but does not convert images.
- Default `rawData` values exist only for the machine and type pairs seen in the samples. Other pairs start empty, so give every value you need.
- `createSetting` makes hand-made (`editor`) settings. AI test-matrix settings are read and written as they are, but this package does not create new ones.
- Rotary mode is supported for the CO2 `ZY013` only, because that is the only sample. Pass `processingMode: 'rotary'` to `createSetting`. The attachment type (`rotaryAttachmentType`) is kept as read but is not set for you.

[Back to Top](#table-of-contents)

## Disclaimer

This is an independent project. It is not made, endorsed, or supported by xTool. xTool and xTool Studio are trademarks of their respective owners. The names are used only to say which software this package works with.

The MXS format was worked out by reading sample files. It may change without notice. Use this package at your own risk, and keep a backup of your material library.

[Back to Top](#table-of-contents)

## Buy Me a Coffee

If this app, code, or repository has helped you or someone you know, please consider donating. I appreciate any help to offset the costs of development and/or AI Credits.

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/P1V529Z7ZP)

[Back to Top](#table-of-contents)

## License

Apache 2

[Back to Top](#table-of-contents)

## Copyright

(c)2026 Richard McQuiston. All rights reserved.

[Back to Top](#table-of-contents)
