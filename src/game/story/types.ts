import type { LocomotionMode } from '../../types/game';
import type { WorldCoord } from '../../types/world';
import type { StoryActorLook, StoryActorPose } from '../storyActor';
import type { CastId } from './cast';
import type { PlaceId } from './places';

export type FlagValue = string | number | boolean;
export type Flags = Record<string, FlagValue>;

/**
 * A test on story state. `flag`, `!flag`, `flag=value`, `flag!=value` or `quest:id` (finished).
 * An array needs every entry to hold.
 */
export type Cond = string | readonly string[];

/** `you` is the player and `narrator` has no name plate. */
export type Speaker = CastId | 'you' | 'narrator' | 'skip' | 'marina';

export interface Choice {
  say: string;
  if?: Cond;
  set?: Flags;
  then?: Scene;
  /** Return to the same choices afterwards: a wrong answer, or a question that can be asked before moving on. */
  again?: boolean;
}

export type Line =
  | readonly [who: Speaker, text: string]
  | { choose: readonly Choice[] }
  | { if: Cond; then: Scene; else?: Scene }
  | { set: Flags };

export type Scene = readonly Line[];

export interface Staging {
  who: CastId;
  /** Null takes the character off stage. */
  at: PlaceId | null;
  pose?: StoryActorPose;
}

export interface StepBase {
  id: string;
  /** One short instruction for the tracker. */
  objective: string;
  /** Skips the step unless the condition holds. */
  if?: Cond;
  /** Who stands where. It carries over to the later steps of the quest. */
  cast?: readonly Staging[];
  /** Moves the clock when the step starts, behind a fade. */
  clock?: { hour: number; label?: string };
  /** Named in the tracker, and keeps the player on foot. */
  carrying?: string;
  set?: Flags;
  /** Plays once the step's own work is finished. */
  after?: Scene;
}

export interface LookSpot {
  id: string;
  at: PlaceId;
  /** Verb phrase after the key, such as "Read the plaque". */
  prompt: string;
  scene: Scene;
  radius?: number;
  /** Worth a look, but not what the step is after. */
  decoy?: boolean;
}

export type Step = StepBase & (
  | { do: 'talk'; who: CastId; scene: Scene }
  | { do: 'scene'; scene: Scene }
  | { do: 'reach'; at: PlaceId; radius?: number }
  /** Find and examine things. With `search`, only the area is marked and the player has to look. */
  | { do: 'look'; spots: readonly LookSpot[]; need?: number; search?: { at: PlaceId; radius: number } }
  /** Walk with someone, or shadow them without being noticed. */
  | { do: 'follow'; who: CastId; route: readonly PlaceId[]; speed?: number; leash?: number;
      tail?: { near: number; far: number }; barks?: readonly { at: number; who: Speaker; text: string }[] }
  | { do: 'run'; route: readonly PlaceId[]; seconds: number; modes: readonly LocomotionMode[] }
  | { do: 'photo'; subject: PlaceId; height: number; from: PlaceId; radius: number; hideSpot?: boolean; hint: string }
  | { do: 'wait'; at: PlaceId; from: number; to: number; radius?: number }
  | { do: 'trolley'; at: PlaceId; radius?: number }
  | { do: 'sneak'; from: PlaceId; to: PlaceId; guards: readonly { who: CastId; patrol: readonly PlaceId[] }[] }
  | { do: 'code'; at: PlaceId; prompt: string; label: string; answer: string; hints: readonly string[] }
  | { do: 'listen'; at: PlaceId; seconds: number; radius?: number; sound: 'tape' | 'tree' | 'wind' | 'water' }
  | { do: 'ending'; endings: readonly Ending[] }
);

export type StepKind = Step['do'];

export interface Ending {
  id: string;
  if?: Cond;
  title: string;
  lines: readonly (string | { if: Cond; text: string })[];
}

export interface Quest {
  id: string;
  kind: 'main' | 'side';
  title: string;
  /** One or two sentences for the journal. */
  summary: string;
  /** Main quests open an act with a title card. */
  act?: ActId;
  /** When it happens, shown when the quest begins: "Week 4, Tuesday". */
  when?: { label: string; hour: number };
  /** Main quests start by themselves once this holds. Side quests appear with their giver. */
  if?: Cond;
  giver?: { who: CastId; at: PlaceId; pose?: StoryActorPose };
  /** Keeps a copy of the save from just before the quest, so a different ending can be played later. */
  checkpoint?: boolean;
  steps: readonly Step[];
  reward: { cash?: number; gpa?: number };
}

export type ActId = 1 | 2 | 3 | 4;

export interface Act {
  id: ActId;
  title: string;
  subtitle: string;
}

export interface CastMember {
  name: string;
  /** Short description for the name plate. */
  role: string;
  look: StoryActorLook;
  /** What the player calls them once this holds. */
  later?: { if: Cond; name: string; role: string };
}

export interface TapeEntry {
  id: string;
  title: string;
  /** The journal lists the tape once this holds. */
  if: Cond;
  transcript: string;
}

/** What the engine needs to know about the world each frame. */
export interface StoryFrame {
  dt: number;
  position: WorldCoord;
  mode: LocomotionMode;
  grounded: boolean;
  hour: number;
  /** The Blue Line is standing at the campus platform. */
  trolleyStopped: boolean;
  /** Whether a watcher at one point has a clear line to another. */
  canSee(from: WorldCoord, to: WorldCoord): boolean;
  /** How far a point is from the middle of the picture: 0 is centred, 1 is the edge. */
  aim(target: WorldCoord): number;
}
