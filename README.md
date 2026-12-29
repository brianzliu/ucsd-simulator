# UCSD Campus Simulator

A full-size UC San Diego you can walk around in your browser.

**[Play it now](https://www.ucsdsimulator.com)** on a computer or a phone. There is nothing to install.

![Geisel Library in the simulator, seen from Library Walk](docs/images/geisel.webp)

## What's in it

- **The whole campus at 1:1 scale**, from the health sciences campus to Scripps Pier and Black's Beach. Ground and building heights come from public laser surveys.
- **Ways to get around:** on foot, skateboard, scooter or jetpack, or by riding the Blue Line trolley and the Triton Transit buses.
- **Campus life:** passers-by to talk to, games on the fields, surfers on real waves, and a basketball game inside LionTree Arena.
- **Interiors:** walk into Geisel Library, Price Center, the bookstore, lecture halls, labs, the Data Science Building, dining halls and the Fallen Star cottage. Their windows show the rooms from outside.
- **Day and night**, with a sun and moon that rise and set over the Pacific.
- ***Low Tide*,** a story about a trail of old cassettes across campus. It is an early version. [Read about it](docs/story.md) (contains spoilers).

## Run it yourself

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
git clone https://github.com/brianzliu/ucsd-simulator.git
cd ucsd-simulator
npm install
npm run dev
```

Then open the address it prints. Press `H` in the game for the controls.

## Help build it

You don't need to be a 3D expert. Knowing what the real campus looks like is just as useful.

- **Have a favourite building?** [Detail it](CONTRIBUTING.md#detail-a-building), any one you like, and get your name in the game's credits.
- **Something looks wrong?** [Open an issue](https://github.com/brianzliu/ucsd-simulator/issues/new/choose).
- **Want to make a change?** Start with [CONTRIBUTING.md](CONTRIBUTING.md), then pick a [good first issue](https://github.com/brianzliu/ucsd-simulator/labels/good%20first%20issue).
- **Curious where it's going?** See the [roadmap](ROADMAP.md).

## Documentation

| Read | For |
| --- | --- |
| [AGENTS.md](AGENTS.md) | How the code is organised, coordinates, and how to add buildings and roads |
| [docs/world-inspection.md](docs/world-inspection.md) | Looking at the world while you edit it |
| [docs/building-specs.md](docs/building-specs.md) | Building exteriors from survey data |
| [docs/people.md](docs/people.md) | Characters and clothes |
| [docs/story.md](docs/story.md) | Writing quests |

### Surveyed building meshes

This pipeline builds a model and its collision data from a building's surveyed footprint and height. It needs Blender 4.5, or `BLENDER_BIN` set to the Blender executable. Playing the game does not need Blender.

```bash
npm run building-mesh -- build --building jacobs_hall
npm run building-mesh -- validate --building jacobs_hall
npm run building-mesh -- review --building jacobs_hall
npm run building-mesh -- publish --building jacobs_hall
```

Drafts are saved in `map-agents/building-runs/survey-mesh/<building-id>/`, or in the folder given with `--out`. Review uses headless Chrome, which can be located with `CHROME_PATH`. Published meshes go to `public/building-meshes/`. Add `?buildingEngine=legacy` to the address to compare with the original models.

## License

The code is under the [MIT License](LICENSE). Map data, models, textures and fonts come from other projects with their own terms. See [CREDITS.md](CREDITS.md).

---

<sub>This is an unofficial project. It is not affiliated with, sponsored by or endorsed by UC San Diego or the University of California. Names of places and organisations belong to their owners and are used only to identify real locations. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).</sub>
