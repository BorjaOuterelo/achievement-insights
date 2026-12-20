# Achievement Insights

A [Millennium](https://steambrew.app) plugin that brings [SteamHunters](https://steamhunters.com) achievement data into the Steam desktop client: how long a 100% takes, how hard each achievement is, and which ones you can miss.

![Game page with the Achievement Insights tile](docs/screenshots/game-page.png)

## What it adds

### Game page

- **A tile next to play time and achievements**: time to 100% (median or fastest), the game's points, and a warning when achievements are missable or unobtainable. For games with DLC or extra achievement sets it also shows how many sets you've finished ("1/3 sets complete · 47 left"). Click it to open the game on SteamHunters.
- **A box above Steam's achievements** with the rest of the numbers: median and fastest 100%, achievement count, points, how many players perfected the game, and which achievements are missable or unobtainable.

<img src="docs/screenshots/library-box.png" alt="Achievement Insights box on the library game page" width="500">

### Library list

Steam's achievement badge and your percentage next to each game you've started. It turns gold at 100%, and it's half coloured when you've finished some achievement sets but not all.

<img src="docs/screenshots/library-badges.png" alt="Achievement badges in the library list, full and half colour" width="300">

### Library Filters and dynamic collections

A **Time to 100%** section in Steam's Library Filters: Under 5h, 5–20h, 20–50h, 50h+, and 100% possible (no unobtainable achievements). It works anywhere Steam's filters do, so you can also use it in a dynamic collection, for example "Unplayed, under 5h to 100%", which keeps itself up to date.

![Ticking "Under 5h" in Library Filters narrows the library to the quick games](docs/screenshots/library-filter.gif)

It only knows games whose page you've opened at least once: the plugin never fetches your whole library from SteamHunters.

### Achievements window

Under each achievement: its SteamHunters points and tags (Missable, Unobtainable, Grind, Online, No hit...). The toolbar gets an **Insights** switch to hide them, and an **Insights** filter next to Steam's own one, to list only the missable achievements, the unobtainable or conditional ones, those with a given tag, or the hardest 10% by points. Hidden achievements keep their name and description hidden until you click them, as in Steam, but still show their points and tags, so you know a hidden one is missable without the spoiler.

![The Insights switch and filter in Steam's achievements window](docs/screenshots/achievements.gif)

### Store and community pages

Store pages get the same box as the game page, and community achievement pages get the same points and tags.

<p>
  <img src="docs/screenshots/store-box.png" alt="Achievement Insights box on a store page" width="340">
  <img src="docs/screenshots/community-chips.png" alt="Points and tag chips on the community achievements page" width="480">
</p>

## Settings

Everything can be turned off on its own in the plugin's settings in Millennium, and changes apply straight away. Everything is on by default.

<p>
  <img src="docs/screenshots/settings-1.png" alt="Settings: game page and library list" width="260">
  <img src="docs/screenshots/settings-2.png" alt="Settings: achievements window and web pages" width="260">
</p>

| Section         | Setting                                          | What it does                                               |
| --------------- | ------------------------------------------------ | ---------------------------------------------------------- |
| Game page       | Achievement Insights tile                        | The tile next to play time                                 |
|                 | Time to 100%, with Which time: Median or Fastest | The time on the tile                                       |
|                 | Points                                           | The game's SteamHunters points on the tile                 |
|                 | Missable and unobtainable warnings               | The ⚠ part of the tile                                     |
|                 | Your achievement sets                            | "1/3 sets complete · 47 left", for games with several sets |
|                 | Achievement Insights box                         | The box above Steam's achievements                         |
| Library list    | Achievement badge                                | The badge next to games you've started                     |
|                 | Percentage                                       | Your percentage next to the badge                          |
|                 | Half-colour badge                                | Half colour when some sets are complete and others aren't  |
|                 | Time to 100% filter                              | The section in Library Filters and dynamic collections     |
| Achievements    | Details in the achievements window               | Points and tags under each achievement                     |
|                 | Insights switch in the toolbar                   | Off: the details are always shown                          |
|                 | Insights filter                                  | The filter next to Steam's own                             |
|                 | Points chip, Tag chips                           | Which details to show (also used on community pages)       |
| Steam web pages | Achievement Insights box on store pages          | The box on store pages                                     |
|                 | Chips on community achievement pages             | Points and tags on community pages                         |
|                 | Cached data: Clear                               | Forgets the saved data, so each game is fetched again      |

## Install

You need the Steam desktop client with [Millennium](https://steambrew.app) installed. Achievement Insights isn't in Millennium's plugin list yet. Until it is:

1. Download `achievement-insights-<version>.zip` from the [latest release](https://github.com/BorjaOuterelo/achievement-insights/releases/latest).
2. In Steam, open Millennium's settings → Plugins → **Browse local files**. This opens the plugins folder (`~/.local/share/millennium/plugins` on Linux, `millennium\plugins` in your Steam folder on Windows).
3. Extract the zip there, so you get an `achievement-insights` folder. If you extracted it somewhere else, copy the whole folder: it includes a hidden `.millennium` folder with the plugin's code.
4. Enable **Achievement Insights** in the plugins list and restart Steam.

To update, delete the `achievement-insights` folder and repeat with the newer zip. Installs from a zip don't update themselves.

To build it from source instead, see [CONTRIBUTING.md](CONTRIBUTING.md). Points and tags in the achievements window need Steam in English (see below).

## Where the data comes from, and what it sends

All the numbers come from SteamHunters' JSON API (`/api/apps/{id}` and `/api/apps/{id}/achievements`). The plugin sends only the app ID of the game you're looking at: no account name, Steam ID or library list.

It's polite to SteamHunters: at most one request a second, only for the game you open, cached for 6 hours in the plugin's backend and a week in Steam. On a 429 or 5xx answer it pauses every request for 1 to 30 minutes (or as long as `Retry-After` says).

## Known limitations

- **Steam in English only, for the achievements window.** SteamHunters names achievements in English, and the plugin matches them by name, so with Steam in another language the points and tags don't appear there. The rest works in any language.
- **The Time to 100% filter only knows games you've opened**, because it never fetches in bulk.
- **Steam updates can break it.** The achievements window has no stable hooks, so a Steam update may hide the details there until the plugin is updated. Each part is independent, so the others keep working.
- **The API is undocumented**, so SteamHunters may change it. When data is missing the plugin shows nothing rather than wrong numbers.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, checks and tests, and [AGENTS.md](AGENTS.md) for how the code is organised.

## Credits

Achievement Insights is a fan project. It is not made by or affiliated with SteamHunters or Valve; all achievement statistics come from [SteamHunters](https://steamhunters.com).

The Steam UI plumbing (play-bar mounting, Library Filters patch, request queue, settings panel) is adapted from [ProtonDB Library Badges](https://github.com/Yohlo/protondb-library-badges) by Yohlo, MIT licensed. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Licence

MIT
