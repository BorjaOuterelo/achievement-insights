# Changelog

All notable changes to Achievement Insights are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- The README's install steps use Millennium's **Browse local files** button and explain how to update a manual install.

## [0.1.3] - 2026-12-20

### Added

- Each GitHub release has a ready-to-install zip, so you can install the plugin without building it.
- The plugin ships with its licence and the third-party notices.

## [0.1.2] - 2026-12-20

### Added

- This changelog. Each GitHub release now uses its version's section as release notes.

## [0.1.1] - 2026-12-20

### Fixed

- When SteamHunters answered 429 or 5xx without a `Retry-After` header, the plugin threw an error instead of pausing, so other games kept sending requests. It now always pauses.
- The achievements window shows your current unlocks, and keeps unlock dates in filtered views.
- After opening another game, the Insights filter showed the previous game's options and counts.
- The game page tile now always sits after Steam's own Achievements stat; its position used to change from one visit to the next.
- The game page tile ends with "…" instead of being cut off when the play bar is short of room (a narrow window, or a theme that caps each stat's width). The tooltip still has all of it.
- One failing settings listener no longer stops the others from updating.

### Changed

- The README explains every feature and setting, with animations of Library Filters and the achievements window.

### Added

- CONTRIBUTING.md, unit tests, luacheck and CI for contributors.

## [0.1.0] - 2026-12-19

First release.

### Added

- A tile on the game page with the time to 100% (median or fastest), the game's SteamHunters points, warnings for missable and unobtainable achievements, and your progress through achievement sets. Click it to open the game on SteamHunters.
- A box above Steam's achievements on the game page with the rest of the numbers.
- Steam's achievement badge and your percentage next to each started game in the library list, gold at 100% and half coloured when only some sets are complete.
- A Time to 100% section in Library Filters, which also works in dynamic collections.
- Points and tags under each achievement in Steam's achievements window, with an Insights switch and an Insights filter in its toolbar.
- The same box on store pages, and the same points and tags on community achievement pages.
- A setting for every part, in Millennium's plugin settings.

[Unreleased]: https://github.com/BorjaOuterelo/achievement-insights/compare/v0.1.3...HEAD
[0.1.3]: https://github.com/BorjaOuterelo/achievement-insights/compare/v0.1.2...v0.1.3
[0.1.2]: https://github.com/BorjaOuterelo/achievement-insights/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/BorjaOuterelo/achievement-insights/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/BorjaOuterelo/achievement-insights/releases/tag/v0.1.0
