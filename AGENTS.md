# AGENTS.md

Achievement Insights is a [Millennium](https://steambrew.app) plugin for the desktop Steam client. It shows [SteamHunters](https://steamhunters.com) achievement data in the library, in Steam's achievements window, and on store and community pages. See README.md for what the user sees.

## Commands

```sh
bun install
bun run build                  # millennium-ttc prod build -> .millennium/Dist (gitignored)
bun run dev                    # dev build
bun run format                 # Prettier (TS, Markdown, imports sorted) + StyLua (Lua)
bun run check                  # format check, both typechecks, luac syntax check, luacheck
bun run test                   # bun test (tests/*.test.ts) + lua tests/backend_test.lua
```

`luacheck` is a system tool: `yay -S luacheck` (config in `.luacheckrc`).

Formatting is set by `.prettierrc.json`, `stylua.toml` and `.editorconfig`; run `bun run format` instead of formatting by hand.

Unit tests cover the logic (queue, parsing, chips, settings, backend brake); `tests/setup.ts` stands in for Steam. CI (`.github/workflows/ci.yml`) runs check, test and build on every push. The tests can't see Steam's UI, so before calling a change done, run `bun run check`, `bun run test` and the build, then check the change in Steam (see "Testing in Steam"). If you can't test in Steam, say so rather than claiming a UI change works.

Install for development by symlinking the repo into Millennium's plugins folder, then enable the plugin and restart Steam:

```sh
ln -s "$PWD" "${XDG_DATA_HOME:-$HOME/.local/share}/millennium/plugins/achievement-insights"
```

A new build only loads after Steam restarts (`steam -shutdown`, then start Steam again).

## Layout

Three runtimes, each with its own limits:

- `backend/main.lua`: Lua backend, and the only code that talks to SteamHunters (6h cache, rate-limit brake). Global functions named `insights_*` are what the other two call through `callable(...)`. Every one returns a string (JSON or `"ok"`).
- `frontend/`: runs in the Steam client (SharedJSContext). React comes from Steam (`window.SP_REACT`, see `frontend/tsconfig.json`), so don't add a React dependency. `index.tsx` attaches each feature in `FEATURES` to the main desktop window only.
- `webkit/index.tsx`: injected into store and community pages. No React, and no access to the client's localStorage. It gets settings from the backend (`insights_get_settings`), which the client pushes there on every change.
- `shared/`: plain TS used by both frontend and webkit (chips, the insights box, palette, SteamHunters parsing in `steamhunters-data.ts`, `dom.ts`, `throttle.ts`). Keep it free of React, `@steambrew/*` and client-only globals.

```
frontend/
  features/           One folder per feature
    badge/            Tile in the game page's play bar
    library-box/      Box at the top of the game page's right column
    sidebar-progress/ Achievement badge and % in the library list
    library-filter/   "Time to 100%" groups in Library Filters
    achievement-rows/ Chips, Insights switch and filter in the achievements window
    settings/         Settings panel (Millennium → Plugin Settings)
  stores/             steamhunters.ts (cached, queued fetches), settings.ts
  lib/                Steam helpers (class lookup, mounting React, progress, icon)
  utils/              log, storage, DOM observer
docs/screenshots/     README images
```

## Conventions

- A feature lives in `frontend/features/<name>/` and exports `init<Name>(doc): () => void`. It must clean up fully in the returned teardown, and read `getSettings()` live (or `subscribeSettings`) so toggles apply without a restart.
- New setting: add it to `Settings` and `DEFAULTS` in `frontend/stores/settings.ts`, and a control in `features/settings/components/settings-panel.tsx`. If webkit uses it, also add it to `WebSettings` in `webkit/index.tsx` (missing values there default to on).
- Use `utils/storage.ts` for localStorage (it swallows quota and JSON errors) and `utils/dom.ts` for styles and observers.
- Log with `log()` from `frontend/utils`, never bare `console.log`.
- Wrap anything that touches Steam internals in try/catch: one broken feature must not take down the others.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org): `type(scope): summary`, with the summary in the imperative ("add", not "added"). Types: `feat`, `fix`, `docs`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`. The scope is optional and names the feature (e.g. `feat(store): ...`, `fix(library-filter): ...`). Mark breaking changes with `!` (`feat!: ...`) or a `BREAKING CHANGE:` line in the body.
- Commit in small logical steps: one logical change per commit, each one building and passing `bun run check` on its own (see `gitworkflows(7)`, "Separate changes"). Keep formatting-only changes in their own commit.

## Things that are easy to break

- **SteamHunters rate limits.** Every request goes through the queue in `frontend/stores/steamhunters.ts` (at most 1 a second, newest first, paused on rate limit) and the backend cache and backoff. Only request the game the user is looking at; never fetch in bulk or bypass the queue. The Library Filter reads `apps.cached()` only, so it knows just the games whose page was opened, and that's intended. The API is undocumented, so parse defensively (see `parseApp` and `parseAchievements` in `shared/steamhunters-data.ts`).
- **Title matching.** Chips are matched to achievements by title text (`shared/achievement-chips.ts`), and SteamHunters titles are English, so chips only appear when Steam is in English. Known limitation (TODO in that file).
- **Library Filters** (`features/library-filter/filter-patch.ts`): filter groups 10 and 11 are ours (Steam uses 0–8, ProtonDB Badges uses 9). `TIME_BUCKETS` are stored by position in users' dynamic collections, so don't reorder or remove them, only append. The patch is never undone on disable, on purpose: ProtonDB Badges wraps the same methods.
- **Achievements window** (`features/achievement-rows`): Steam's Nov 2026 window has no class modules, so this matches title text and clones Steam's own elements. Expect it to break on Steam updates; keep changes small and defensive.
- **Steam class names are hashed** and change between builds. Look them up with `findClassModule` or `classModuleFinder` (see `lib/steam.ts`, `lib/stat-mount.tsx`); never hard-code a hashed class.
- **Version** is in `package.json` and `plugin.json`, and in the backend User-Agent in `backend/main.lua`. Bump all three together, and move the `Unreleased` entries in `CHANGELOG.md` under the new version. Write changelog entries for players (what they see), not as commit messages. The GitHub release for a version uses its changelog section as notes. Never move a tag that has been pushed: release a new version instead.

## Testing in Steam

Changes are tested in the real client, not only by type checks.

- Remote debugging: start Steam with `steam -cef-enable-debugging`, and CEF listens on `127.0.0.1:8080`. (Steam now deletes the old `.cef-enable-remote-debugging` file at startup, so that file no longer works.) Only do this with the user's go-ahead: it gives full control of their Steam client. Restart Steam normally afterwards to close the port.
- Targets: `SharedJSContext` (plugin code; navigate with `SteamClient.URL.ExecuteSteamURL('steam://nav/games/details/<id>')`), `Steam` (main window DOM), and the store and community pages, which appear under their page titles.
- The achievements window opens inside the main `Steam` window (`/library/app/<id>/achievements/my`).
- Millennium's plugin panels open with `Millennium.openQuickAccess({ plugin: '<id>' })` in SharedJSContext.
- Plugin logs: `~/.local/share/Steam/logs/console-linux.txt` (look for `achievement-insights`).
- Good test games: Shantae and the Pirate's Curse (345820) has 13 missable achievements. Team Fortress 2 (440) has 4 unobtainable ones. Vampire Crawlers (3265700) has several achievement sets, so it shows the half-colour badge.
- If the screen locks, Steam stops rendering: the debug port stops answering and a fresh start never shows its UI, until the session is unlocked. For long unattended tests, keep the screen from locking first (on KDE, `kde-inhibit --screenSaver`).
- Don't click links that open the user's browser, and don't drive Steam while the user is using it.

## Rules

- **Millennium guidelines** ([Submitting Plugins](https://docs.steambrew.app/developers/submitting-plugins)). The plugin must not be primarily AI-generated, and AI assistance must be disclosed in the submission pull request. Never rewrite code, comments or history to make AI-written work look human-written: the guidelines forbid it outright. The plugin must do something specific to the Steam client (not just add or hide a store button). The native-look and no-themes rules are under **Look** below.
- **Releases.** Every update needs a new pull request to [PluginDatabase](https://github.com/SteamClientHomebrew/PluginDatabase) that pins the new commit, and users only get it once that is merged. Pushing a `v*` tag runs `.github/workflows/release.yml`, which builds, packages the same files Millennium's store does (`plugin.json` `include` lists the extra ones), and publishes the GitHub release with the zip and the version's `CHANGELOG.md` section. Never modify those pull requests from an agent session (no comments, edits or pushes); draft text for the user to post instead.
- **Achievements only.** No collection, backlog or "move to collection" features. These were removed on purpose.
- **Be polite to SteamHunters.** Fetch only for the game the user opens. Never fetch in bulk or in the background. Keep the one-request-a-second queue, the caches (6h in the backend, 7 days in the client) and the 429/5xx brake.
- **Naming.** The UI says "Achievement Insights" (or "Insights" where space is short). Mention SteamHunters only next to a link to it (e.g. "Data: SteamHunters ↗"). Code and docs may name SteamHunters as the data source. Use "players", not "hunters".
- **Fan project.** Never imply the plugin is made by or affiliated with SteamHunters or Valve.
- **Settings.** Every visible piece has an on/off setting in `frontend/stores/settings.ts` and the settings panel, on by default.
- **Prefixes.** CSS classes, element ids and data attributes start with `ach-insights-`. localStorage keys start with `ach-insights:`.
- **Look.** Use Steam's own components from `@steambrew/client` where one exists (menus, buttons, toggles, dropdowns, checkboxes). Otherwise reuse Steam's own markup and classes, or copy Steam's own elements. Use Steam's colour variables through `shared/palette.ts`, never fixed theme colours. On store and community pages, use the pages' own classes (e.g. `block`, `block_title`). Millennium's guidelines forbid supporting or advertising specific themes, so check with Steam's default look and leave themes to restyle the plugin.
- **No migrations yet.** Nothing has been released, so don't add code that migrates old names or storage.
- **Screenshots.** Images in `docs/screenshots/` must not show personal data: no account name, avatar, profile URL, friends or unlock dates. Crop to the plugin's part of the screen, and use a game with nothing unlocked for achievement shots.
- **Credits.** Parts of the Steam UI code are adapted from [ProtonDB Library Badges](https://github.com/Yohlo/protondb-library-badges) (MIT). They're credited in the README and THIRD_PARTY_NOTICES.md. Keep both, and keep THIRD_PARTY_NOTICES.md accurate if you copy more.
- Licence: MIT.
