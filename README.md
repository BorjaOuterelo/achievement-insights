# Achievement Insights

A [Millennium](https://steambrew.app) plugin that brings [SteamHunters](https://steamhunters.com) achievement data into Steam.

![Game page with the Achievement Insights tile](docs/screenshots/game-page.png)

What it adds:

- a tile on the game page (next to play time) with time to 100%, points, and a warning if anything is missable or unobtainable. Click it to open the game on SteamHunters. For games with DLC achievement sets it also shows how many sets you've finished
- a box in the right column of the game page with the rest of the numbers

  <img src="docs/screenshots/library-box.png" alt="Achievement Insights box on the library game page" width="500">

- the achievement badge + % next to each game in the library list. Half coloured if you finished some sets but not all
- a "Time to 100%" section in Library Filters (also works in dynamic collections). It only knows about games whose page you've opened, since it doesn't fetch anything in bulk

<p>
  <img src="docs/screenshots/library-badges.png" alt="Achievement badges in the library list, full and half colour" width="300">
  <img src="docs/screenshots/library-filter.png" alt="Time to 100% section in Library Filters" width="420">
</p>

In the achievements window you get points and tags (Missable, Grind, Online...) under each achievement, an Insights switch to hide them, and a filter next to Steam's own one. Hidden achievements stay hidden until you click them.

![Achievements window with points and tags](docs/screenshots/achievements-window.png)

| Insights filter                                               | Filtered to missable achievements                                                |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| ![Filter menu](docs/screenshots/achievements-filter-menu.png) | ![Only the 13 missable achievements](docs/screenshots/achievements-missable.png) |

The store page gets the same box, and the community achievements page gets the same chips.

<p>
  <img src="docs/screenshots/store-box.png" alt="Achievement Insights box on a store page" width="340">
  <img src="docs/screenshots/community-chips.png" alt="Points and tag chips on the community achievements page" width="480">
</p>

Everything can be turned off individually in Millennium's plugin settings.

<p>
  <img src="docs/screenshots/settings-1.png" alt="Settings: game page and library list" width="260">
  <img src="docs/screenshots/settings-2.png" alt="Settings: achievements window and web pages" width="260">
</p>

## Build and install

```sh
bun install
bun run build
ln -s "$PWD" "${XDG_DATA_HOME:-$HOME/.local/share}/millennium/plugins/achievement-insights"
```

Enable it in Millennium and restart Steam.

## Where the data comes from

SteamHunters' JSON API (`/api/apps/{id}` and `/api/apps/{id}/achievements`). It's not documented, so it may break. The plugin only requests the game you're looking at, max one request per second, cached 6h in the backend and a week in the client. If it gets a 429/5xx it stops everything for a while (1 to 30 min, respects Retry-After).

## Credits

Achievement Insights is a fan project. It is not made by or affiliated with SteamHunters or Valve; all achievement statistics come from [SteamHunters](https://steamhunters.com).

The Steam UI plumbing (play-bar mounting, Library Filters patch, request queue, settings panel) is adapted from [ProtonDB Library Badges](https://github.com/Yohlo/protondb-library-badges) by Yohlo, MIT licensed. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## License

MIT
