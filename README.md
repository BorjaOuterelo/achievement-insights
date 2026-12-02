# Achievement Insights

Millennium plugin that shows SteamHunters data (time to 100%, points, missable/unobtainable achievements) in the Steam library.

Still WIP.

## Build

```sh
bun install
bun run build
ln -s "$PWD" "${XDG_DATA_HOME:-$HOME/.local/share}/millennium/plugins/achievement-insights"
```

## Credits

The Library Filters patch is adapted from [ProtonDB Library Badges](https://github.com/Yohlo/protondb-library-badges) by Yohlo (MIT). See THIRD_PARTY_NOTICES.md.
