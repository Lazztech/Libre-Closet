# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## Unreleased

## 0.7.0 2027-01-02

#### Added

- Help and Support UI: question-mark navbar button opens a dropdown with Help & docs (GitHub README), What's new (changelog), Run diagnostics, and Report an issue (Discord, GitHub). Mirrored in the mobile sidebar drawer with an Account section at the top (Register, Login, account management). Configurable HELP_DISCORD_URL, version footer, i18n across 7 languages. (#188)

## 0.6.2 2026-12-24

#### Added

- Calendar: added a °C/°F toggle for the weather forecast (remembered in a cookie), overriding the Accept-Language default (#157)
- Garment page: rotate the photo left or right (#141)

#### Fixed

- Stop HTMX nesting the full page inside auth forms (#145)
- Default the htmx target to main globally so swaps update the correct region (#145)
- Filter modal radios are focusable and visible to screen readers (#137)
- Password reset hardening: cap PIN guesses at 5 attempts, expire reset PINs after 15 minutes, and delete used reset records safely without affecting the user account
- HTMX auth form success redirects now respond with HX-Redirect and status 200 so the browser navigates to the destination instead of swapping content (#185)

## 0.6.1 2026-12-20

#### Added

- Expanded Danish translations for landing copy and form validation (#152)

#### Fixed

- Garment colors were not translated; color picker now shows localized color names in all 7 languages (#153)
- Pinned Playwright CI jobs to ubuntu-24.04 runner (#175)

## 0.6.0 2026-10-5

#### Added

- Weather on calendar page for aiding in outfit scheduling
- Danish language support

#### Fixed

- Bug in v0.4.0 migration that lost outfit_garments table data
- Missing closing div tag

## 0.5.1 - 2026-09-10

#### Added

- Add explicit save confirmation to garment upload flow
- Camera option for garment photo upload

#### Fixed

- Pre-select first garment in builder and fix Handlebars rendering

## 0.5.0 - 2026-06-26

#### Added

- Garment color combination support
- Garment washing details
- Garment acquisition date
- Garment archival
- Garment cloning

#### Fixed

- Visual bug on outfit builder

## 0.4.1 - 2026-06-15

#### Fixed

- Fix DISABLE_REGISTRATION logic

## 0.4.0 - 2026-06-13

#### Added

- Wardrobe sharing from one user to another with either view only or edit permissions

## [0.3.2] - 2026-06-09

#### Added

- Background removal toggle for garment photo uploads

## [0.3.1] - 2026-05-26

#### Changed

- Server HttpAdapter to Fastify, resulting in nearly a 2x throughput increase and almost half the latency.

## [0.3.0] - 2026-05-21

#### Added

- Garment image background touch up tool

## [0.2.5] - 2026-05-1

#### Added

- Option to disable register functionality

## [0.2.4] - 2026-04-28

#### Fixed

- Fix garment photo upload cropping

## [0.2.3] - 2026-04-20

#### Added

- Russian language support

## [0.2.2] - 2026-04-17

#### Changed

- Garment and Outfit names now optional

## [0.2.1] - 2026-04-15

#### Fixed

- fix empty outfit click area

## [0.2.0] - 2026-04-10

#### Added

- Clueless inspired outfit builder
- Outfit Scheduling
- Image background removal (Client-side and Server-side)
- Customizable categories

## [0.1.9] - 2026-03-19

#### Fixed

- Rely on http cache layer for images from the file endpoint rather than the service worker
- Extended login validity and added token fingerprint for invalidation on password change

#### Changed

- Change garments query to order by descending order to show new items at the top
- Adjusted garment list sizing on mobile

## [0.1.8] - 2026-03-13

#### Fixed

- Safe area inset for search bar
- S3 file service streaming object handling and config

#### Added

- French, German, and Spanish language support

## [0.1.7] - 2026-03-07

#### Added

- Italian language support

## [0.1.6] - 2026-03-06

#### Added

- Garment search and filter

## [0.1.5] - 2026-03-05

#### Fixed

- Added missing postgresql migration

## [0.1.4] - 2026-03-03

#### Fixed

- Fixed service worker update causing black screen

## [0.1.3] - 2026-03-03

#### Added

- Added garment "lingerie" category

## [0.1.2] - 2026-03-02

#### Fixed

- Fixed images rotate 90 degrees when uploaded

## [0.1.1] - 2026-02-26

### Fixed

- Bug fix for sharing outfits or wardrobes
- Validation to prevent user from submitting image before one is selected

### Changed

- Button label from "copy text" to "share" for clarity

## [0.1.0] - 2026-02-25

### Added

- MVP functionality
