# Ridge Walk North site: how the ground, walls and stairs were traced

`src/world/marshallSite.json`, `marshallWalks.json` and the Coalition building mesh are generated here. The work directory
(`$W`, about 700 MB of tiles) is not part of the repository.

```sh
node game_grid.mjs $W/g_core.bin -345 -290 -105 -10 .5      # from the repository root
python3 build_site.py $W/core.npz $W/g_core.bin preview.png  # marshallSite.json, about 90 s
python3 build_walks.py $W/osm/m.json $W/g_core.bin           # marshallWalks.json and the marshall-east-* ground features
python3 edit_coalition.py original.glb                       # Coalition mesh and colliders
node walk_site.mjs                                           # climbs every stair both ways
```

- `site_data.py` holds what was read by hand: stairs, landings, hand-traced walls, lawns, routes.
- Scan heights are metres above sea level. Game height is scan height - 112.608 + 0.75, checked against the lidar at 14 paved spots.
- Run `node scripts/build_walk_alignments.mjs` after changing a route or a walk.
