# Contributing

Thanks for helping. Bug reports, fixes and small features are all welcome. For anything bigger, open an issue first so we can agree on it before you put the work in.

## Reporting a bug

Please include:

- what you did, what you expected, and what happened
- the game (its Steam app ID if you can), since most problems are specific to one game's data
- your Steam client version (Steam → About Steam), whether you're on the Beta, and your Millennium version
- the plugin's lines from Steam's log (search for `achievement-insights`): `~/.local/share/Steam/logs/console-linux.txt` on Linux, or the `logs` folder inside your Steam folder on Windows

If a theme is active, check whether the problem also happens with Steam's default look.

## Setting up

You need [Bun](https://bun.sh), [Millennium](https://steambrew.app), Lua 5.4 and [luacheck](https://github.com/lunarmodules/luacheck) (from your package manager, or `luarocks install luacheck`).

```sh
bun install
bun run build
ln -s "$PWD" "${XDG_DATA_HOME:-$HOME/.local/share}/millennium/plugins/achievement-insights"
```

Enable the plugin in Millennium and restart Steam. After each `bun run build`, restart Steam to load the new build.

## Before you open a pull request

```sh
bun run format   # Prettier and StyLua
bun run check    # format check, type checks, luacheck
bun run test     # unit tests (bun test) and the Lua backend tests
bun run build
```

CI runs the same commands on every push.

The tests can't see Steam's UI, so also try your change in Steam, with the default look, and say in the pull request what you checked. For UI changes, a screenshot helps.

## How the code is organised

[AGENTS.md](AGENTS.md) has the full guide: the three runtimes (Lua backend, Steam client, store and community pages), where each feature lives, and the parts that break easily. It's written for both people and coding agents. The short version:

- Each feature is a folder in `frontend/features/` with a teardown that undoes everything it added.
- Every visible part has its own setting, on by default.
- Use Steam's own components and colours, so the plugin looks native and themes can restyle it. Don't add code for a specific theme.
- All SteamHunters requests go through the existing queue and caches. Only fetch the game the user is looking at; never fetch in bulk or in the background.
- Classes, ids and storage keys start with `ach-insights-` (or `ach-insights:` for storage).

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org): `type(scope): summary`, for example `fix(library-filter): keep the bucket after a restart`. Keep one logical change per commit, each one passing `bun run check` on its own, and put formatting-only changes in their own commit.

## Out of scope

- Collection, backlog or "move to collection" features (removed on purpose: the plugin is about achievements).
- Anything that fetches data for games the user hasn't opened.
- Code that targets a specific Millennium theme.

## Licence

By contributing, you agree that your contribution is licensed under the [MIT licence](LICENSE).
