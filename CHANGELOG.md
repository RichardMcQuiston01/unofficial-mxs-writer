# CHANGELOG

All notable changes to this project are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

## [0.1.1] - 2026-12-22

### Changed

- The README now says that xTool Studio import of written files is not yet verified.

## [0.1.0] - 2026-12-18

### Added

- `readMxs` and `readMxsFile` read `.mxs` files exported by xTool Studio and keep fields they do not know about.
- `writeMxs` and `writeMxsFile` write one or many materials, with generated IDs and timestamps.
- `createSetting` builds cut, score, engrave, and photo settings with machine codes and defaults for `GS009-CLASS-4` (UV), `ZY013` (CO2), and `GS006` (red).
- Optional cover and effect images, checked to be WebP.
- Round-trip tests against seven trimmed sample exports.
- Default `rawData` for CO2 score settings.
- `processingMode: 'rotary'` option on `createSetting`, written as `LASER_CYLINDER`.
- GitHub Actions workflows: CI on pull requests, and npm publish when a `v*` tag on `main` is pushed.
