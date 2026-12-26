# People

The player, passers-by and story characters share one set of skinned bodies in `public/people`.
`scripts/build_people.py` makes them from MakeHuman data. The game never reads MakeHuman files.

## Sources and licence

Every input is CC0 1.0. The licence text is in [public/people/LICENSE.md](../public/people/LICENSE.md).
The builder refuses a garment, hair or accessory whose own header does not state CC0.

| Source | Used for |
| --- | --- |
| [makehumancommunity/makehuman](https://github.com/makehumancommunity/makehuman), `makehuman/data` at tree `a8bc2d54`, bundled assets only | base mesh, body and face targets, rig, weights |
| [System assets pack](https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip) | skins, eyes, lashes, teeth, brows, hair, `*_casualsuit*`, `*_elegantsuit*`, `female_sportsuit01`, `shoes01`, `shoes05`, `shoes06` |
| [shirts01](https://files.makehumancommunity.org/asset_packs/shirts01/shirts01_cc0.zip) | `toigo_fisherman_sweater`, `toigo_camisole_top` (MRT) |
| [pants01](https://files.makehumancommunity.org/asset_packs/pants01/pants01_cc0.zip) | `toigo_wool_pants` (MRT), `cortu_cargo_pants` (Cortu Johnstone) |
| [shoes01](https://files.makehumancommunity.org/asset_packs/shoes01/shoes01_cc0.zip) | `toigo_ankle_boots_female` (MRT) |
| [glasses01](https://files.makehumancommunity.org/asset_packs/glasses01/glasses01_cc0.zip) | `spamrakuen_tbm_glasses_frames_01` (spamrakuen) |
| [hats01](https://files.makehumancommunity.org/asset_packs/hats01/hats01_cc0.zip) | the baseball cap mesh `toigo_maga_hat` (MRT), with plain cloth. Its texture is not used. |
| hair01 pack from makehumancommunity.org | `toigo_blunt_bob`, `toigo_curled_under_bob` (MRT), `cortu_straight_bangs` (Cortu Johnstone) |

The hair01 pack also holds files under other licences. Do not add one without checking its header.
Backpacks, headphones, helmets, phones, hoods, prints, laptops, boards, scooters, bikes and all motion are our own code.

## Rebuilding

Unpack the packs side by side as `system`, `shirts01`, `pants01`, `shoes01`, `glasses01`, `hats01` and `hair01`, then run:

```bash
npm install --no-save meshoptimizer
python3 scripts/build_people.py --data <makehuman/data> --packs <packs> --meshopt node_modules/meshoptimizer
```

`scripts/people/cast.py` lists the 31 people: build, height, hair, clothes and shoes. `--only player,white_m1` builds a few.

### Beachwear

`public/people/beachwear.bin.gz` dresses people for the beach. It adds no new source: the bodies are the MakeHuman base mesh of the same
31 people, and the trunks are the trousers of `male_casualsuit04` cut above the knee. Rebuild it after `build_people.py`, with the same options:

```bash
python3 scripts/build_beachwear.py --data <makehuman/data> --packs <packs> --meshopt node_modules/meshoptimizer
```

Set `swim` on a `Look` to use it: `trunks` (bare chest, men only), `rash`, `suit` (one-piece) or `shirt` (T-shirt over trunks), with `hem` for the
length of the trunks. `beachwear.ts` cuts the rash guard and swimsuit out of the body when a look first asks for them. A woman given `trunks`
gets a rash guard as well.

## Runtime

- `src/game/people`: `body.ts` poses a skeleton held in one small texture per person, `gait.ts` places the feet,
  `poses.ts` lists the attitudes, `person.ts` combines them, and `wardrobe.ts` dresses a template from a `Look`.
  All templates share one material and each has four levels of detail.
- Steps advance with distance. A planted foot keeps its world position until it lifts, rolling about the toe joint, and the pelvis rides
  between the footholds rather than on the physics height.
- `foothold.ts` looks along each coming footfall. On stairs it moves the foot onto a tread, whole or on its ball, and measures the tread so
  that steps match it. People take one tread at a time, or two when they run. `Gait.ease` is the share of their speed they keep there.
- `mannerOf` in `gait.ts` gives everyone but the player their own stride, foot angle, sway and bounce.
- `src/game/crowd`: `corridor.ts` finds the clear width and ground height of a path, `walker.ts` is one pedestrian, and `crowd.ts` spawns
  them and updates distant ones less often.

- `Person.busy` puts either wrist at a point in body space, while standing, sitting or kneeling.
- `src/world/coast/acts.ts` keeps the people of the gliderport and the beach occupied. A `Routine` runs a list of `Beat`s such as `sip`, `read`,
  `photo`, `brakes` or `build`, with a walk to `at` first if one is given. A `Rally` is a game with a ball or a disc. Both stop for a talk.

## Checking

```bash
node scripts/people_lab.mjs measure          # foot slide, foot height, contacts, frame time, real campus stairs
node scripts/people_lab.mjs film <out-dir>   # contact sheets
node scripts/gait_bench.mjs measure          # the gait alone on flat ground, stairs, ramps and kerbs, in seconds
node scripts/gait_bench.mjs film <out-dir>   # drawn without a browser
node scripts/gait_bench.mjs cycle walk       # joint angles beside published gait data
```

Change `gait.ts` against the bench first, then check with the lab. Lab flights are listed in `src/dev/climb.ts`.

`src/dev/people-lab.html?studio=1` shows bodies, poses and gaits on a plain floor without loading the campus. Its `cast` command films routines and games.

## Sport, uniforms and the hand sign

- `moves.ts` lays clips (a kick, a jump shot) and stances (a dribble, a cheer) over the walk. Everything is written for a right-handed adult of 1.75 m and mirrored for left-handers. `node scripts/moves_lab.mjs <dir> [names]` films them.
- `uniform.ts` paints numbers, team names, sleeves, shorts and socks in the shared shader, from row 11 of the bone texture. Set `Look.uniform`. The teams are in `src/world/campusLife/kits.ts`, and `node scripts/moves_lab.mjs <dir> uniforms` shows them all.
- `trident.ts` makes the Triton hand sign for the pose `trident`. The skeleton has one bone for all four fingers, so the shader folds the ring finger by itself, and the thumb bone turns in to hold it. The player holds `[U]`. `node scripts/moves_lab.mjs <dir> trident` shows it close up.
- `figures.ts` bakes a dressed body into a few hundred painted triangles for distant people and for the arena crowd. A figure can blend between three postures: resting, cheering and the hand sign.
