# The story: Low Tide

A quest game that runs over the free-roam campus. Everyone in it is invented. The places, artworks, dates and class stones are real.

## Plot

On move-in day the player finds a cassette under the class of 1994 stone: *Low Tide, No. 1. If you're new, start here.* It is from a pirate radio show that two students, Skip and Marina, ran in 1993. With their roommate Noor, a fifth-year skater called Dez and June from student radio, the player follows a trail of tapes through the Stuart Collection. The clues mention the Bear (2005) and Fallen Star (2012), so somebody is laying the trail now.

That is Ines, Skip's daughter. Skip has died and left one unplayed tape marked "For Marina. Not for air." Marina turns out to be Officer Dunleavy, who has written parking tickets for 32 years. She took the blame for the transmitter, lost her scholarship and never finished her degree.

The player decides what happens to the tape:

| Ending | Choice | How it goes |
| --- | --- | --- |
| On the Air | Play it at Sun God festival | She is cleared in public, and is angry about how |
| Low Water | Give it to her alone, at the lowest tide | Only three people ever know what it says |
| Two Microphones | Ask her first | She decides, and reads her own half on air. Needs `owned_up` (told her the truth in *Meter Running*) and not `told_june` (kept her name back in *Mind the Rocks*) |

"Go back to the choice" on the ending screen and in the journal returns to the start of *Not for Air*.

## Cast

| Id | Who | Wants |
| --- | --- | --- |
| `noor` | Noor Haddad, roommate | To stop living by her sister's binders |
| `dez` | Dez Okafor, fifth-year | Not to finish, because then it is over |
| `june` | June Pak-Rivera, student radio | A documentary good enough for grad school |
| `ines` | Ines Moran, visual arts grad | To know who her father was |
| `marge` | Officer Dunleavy, parking | To be left alone, and to be asked |
| `whitlow` | Dr. Ansel Whitlow, oceanographer | Unbroken readings |
| `tuck` | Tuck Ferreira, facilities | Three raccoons on the record |
| `bram` | Bram Tillery, orientation leader | To be asked a question he can answer |

Skip and Marina are also heard on tape.

## Quests

| Act | Main quests |
| --- | --- |
| 1. If You're New | `move_in`, `roommates`, `wheels` (timed ride), `side_a` (night) |
| 2. Someone Is Typing | `two_fences` (photo), `three_numbers` (code), `meter` (stealth), `blue_book` (timed run, walk) |
| 3. Marine Layer | `blue_line` (trolley), `tide_log` (code), `handwriting` (deduction, tailing), `rocks` |
| 4. Not for Air | `not_for_air` (the choice), then `on_the_air`, `low_water` or `two_mics`, then `start_here` |

Side quests: `backwards`, `boba`, `one_line`, `dead_air`, `condition_reports`, `raccoons`, `six_am`, `grace_period`. Their givers appear as orange diamonds on the radar and the map.

## Code

| File in `src/game/story/` | Job |
| --- | --- |
| `types.ts` | What quest data can say |
| `quests/` | The quests, act by act. `index.ts` sets the order, act titles and tapes |
| `cast.ts`, `places.ts` | Characters, and named points taken from entrances, artworks, class stones and the pier |
| `engine.ts` | State machine. No rendering or DOM: it takes a `StoryFrame`, emits `StoryEvent`s and has getters for what to show |
| `dialogue.ts`, `conditions.ts`, `save.ts` | Conversations, flag tests, the versioned save in `localStorage` |
| `placement.ts`, `pathfind.ts` | Finds clear ground near a named point, and walkable lines between points |
| `director.ts` | Puts it in the game: actors, beacon, phone camera, trains, autosave |

The interface is in `src/ui/story/`.

## Adding a quest

1. Add a `Quest` to a file in `quests/`. A main quest starts by itself once its `if` holds, in list order. A side quest needs a `giver`, and its first step is normally a `talk` with them.
2. Add any new points to `PLACES`. Prefer `door(...)`, `art(...)` and `stone(...)` to raw coordinates. Points move to the nearest clear spot when the world loads, so they survive small map changes.
3. Put people on stage with `cast`. It lasts until a later step moves them or sets `at: null`.
4. Run the checks below.

```ts
{
  id: 'lost_hat', kind: 'side', title: 'Lost Hat', summary: 'Tuck has lost a hat.',
  if: 'quest:meter', giver: { who: 'tuck', at: 'gilman_corner' }, reward: { cash: 50 },
  steps: [
    { id: 'ask', do: 'talk', who: 'tuck', objective: 'Talk to Tuck', scene: [
      ['tuck', 'It’s orange. You’ll know it.'],
      { choose: [{ say: 'I’ll look.', set: { hat: true } }, { say: 'Why orange?', again: true, then: [['tuck', 'So you’ll know it.']] }] },
    ] },
    { id: 'find', do: 'look', objective: 'Find the hat', spots: [
      { id: 'hat', at: 'grove', prompt: 'Pick up the hat', scene: [['narrator', 'It is very orange.']] },
    ] },
  ],
}
```

Steps: `talk`, `scene`, `reach`, `look`, `follow` (with `tail` to shadow someone), `run`, `photo`, `wait`, `trolley`, `sneak`, `code`, `listen`, `ending`. A step can also set `if`, `clock`, `carrying`, `set` and `after`. Conditions are `flag`, `!flag`, `flag=value`, `flag!=value` and `quest:id`. An array needs all of them.

While someone is being followed, avoided or carried for, or a timed run is on, `restriction()` keeps the player off the jetpack and out of fast travel. A failed step restarts from where it began, with more time or patience each time.

Changing a step's `id` sends saves on that step to the start of the quest. Raise `SAVE_VERSION` only if old saves can no longer be read.

## Checks

```bash
node scripts/story_playtest.mjs            # everything
node scripts/story_playtest.mjs places trips   # after moving a point or changing the map
node scripts/story_playtest.mjs air --out /tmp/story.json
```

It opens the real game in headless Chrome and plays it with key presses and the player's physics, faster than real time and without drawing. `quiet` also plays every side quest and fails each timed and stealth step once. `both` reloads the save at every step. `keys` plays act one in real time with real keyboard and mouse events, which takes about 10 minutes. `node scripts/story_playtest.mjs --help` lists the checks.
