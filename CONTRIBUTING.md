# Contributing

Thanks for helping. Fixes of every size are welcome, including typos and "that tree isn't there".

## Report a problem

[Open an issue](https://github.com/brianzliu/ucsd-simulator/issues/new/choose). For something that looks wrong on campus, say where it is and what the real place looks like. A screenshot helps a lot.

## Make a change

1. **Find or open an issue.** Comment that you're taking it. For anything larger than a small fix, wait for a reply, so you don't spend a weekend on something that won't be merged.
2. **Fork the repository** on GitHub, then clone your fork.
3. **Set it up.** You need Node.js 22 or newer.
   ```bash
   npm install
   npm run dev
   ```
4. **Make a branch** and change one thing: `git switch -c fix-geisel-steps`
5. **Check it.** `npm run build` must pass. Then look at your change in the game.
6. **Open a pull request.** Explain what changed and add before and after screenshots if it's visible.

A maintainer will review it and may ask for changes. That's normal.

## Detail a building

**Pick any building you want.** It can be a plain one that needs a first pass, or a finished one you can improve.

1. **Claim it.** Open a [Detail a building](https://github.com/brianzliu/ucsd-simulator/issues/new?template=building.yml) issue, so two people don't do the same one.
2. **Look at the real thing.** Take photos of every side if you can. Note the windows, doors, materials, roofline and signs.
3. **Find it in the game.** Open the campus map with `G` and search for it. Its ID is in `src/world/campusData.ts` or `src/world/osmBuildings.ts`.
4. **Build it.** Most detailed buildings are a function in `src/world/districts/<area>/` that uses the helpers in [facadeKit.ts](src/world/districts/facadeKit.ts). Start by reading a neighbour's code. Keep the surveyed footprint and height.
5. **Compare.** Put your photo and a screenshot from the same angle in the pull request.

Small steps count. Fixing the window pattern on one wall is a good pull request.

**Can't code?** You can still detail a building. Post your own photos and notes in the issue, and someone can build from them. You get credit too.

## Get credited

The game has a Credits page, on the start screen and below the controls. To be on it, add yourself to [contributors.json](src/ui/contributors.json) in your pull request:

```json
{ "name": "Your name", "github": "your-username", "made": ["Center Hall"] }
```

If a player would notice your change, also add a line to the newest entry of [changelog.json](src/ui/changelog.json), which the game shows under **Updates**. For a big change, also put a few words in `highlights`: the start screen lists those. Write it in plain words, not as a commit message:

```json
{ "text": "Center Hall has its real windows and stairs.", "by": ["your-username"] }
```

It's optional. Use a nickname if you prefer, leave out `github` for no link, and ask any time to be changed or removed. If you helped without a pull request, say in the issue how you'd like to be named and a maintainer will add you.

## Where things are

| You want to change | Look in |
| --- | --- |
| A building or landmark | `src/world/districts/`, `src/world/landmarks.ts`, `src/world/campusData.ts` |
| The ground | `src/world/terrainSculpt.json` |
| A room indoors | `src/interiors/` |
| The story | `src/game/story/quests/` and [docs/story.md](docs/story.md) |
| Menus and the display | `src/ui/` |
| Movement, people, buses | `src/game/` |

[AGENTS.md](AGENTS.md) describes every module and has step-by-step guides. Read the part you need.

## Extra checks

Run these when they apply:

| After changing | Run |
| --- | --- |
| Buildings, terrain or roads | `node scripts/evaluate_map.mjs` |
| Anything near a story point | `node scripts/story_playtest.mjs places trips` |
| Menus or controls | `node scripts/touch_check.mjs` |
| Roads, stops or platforms | `node scripts/transit_check.mjs` |

They need Chrome. Set `CHROME_PATH` if it isn't found.

## Photos, models and other people's work

- **Never commit photos you didn't take.** Link to them in the area's `map-agents/areas/<area>/refs/SOURCES.md`. Git ignores images in `map-agents/`, so you can keep references there while you work.
- **Only add assets with a license that allows it**, such as CC0. Add each one to [CREDITS.md](CREDITS.md).
- **Don't use university logos**, or copy code from a project that has no license.
- **Leave out private details**, such as names, house numbers and recognisable faces.

## Using AI tools

That's fine, and much of this project was made that way. You're responsible for what you submit: run it, look at it, and be able to explain it.

## Style

- Match the code around your change.
- Write commit subjects like `fix(terrain): align the landing with the path`.

By contributing you agree that your work is released under the [MIT License](LICENSE), and to follow the [code of conduct](CODE_OF_CONDUCT.md).
