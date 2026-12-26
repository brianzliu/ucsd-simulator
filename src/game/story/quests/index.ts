import type { StoryScript } from '../engine';
import type { Act, ActId } from '../types';
import { ACT_ONE } from './act1';
import { ACT_TWO } from './act2';
import { ACT_THREE } from './act3';
import { ACT_FOUR } from './act4';
import { SIDE_QUESTS } from './sides';

export const STORY_TITLE = 'Low Tide';

export const ACTS: Record<ActId, Act> = {
  1: { id: 1, title: 'If You’re New', subtitle: 'Fall quarter' },
  2: { id: 2, title: 'Someone Is Typing', subtitle: 'Fall quarter, still' },
  3: { id: 3, title: 'Marine Layer', subtitle: 'Winter quarter' },
  4: { id: 4, title: 'Not for Air', subtitle: 'Spring quarter' },
};

/** Main quests run in this order, each once its condition holds. */
export const SCRIPT: StoryScript = {
  quests: [...ACT_ONE, ...ACT_TWO, ...ACT_THREE, ...ACT_FOUR, ...SIDE_QUESTS],
  tapes: [
    { id: 'tape1', title: 'Low Tide, No. 1', if: 'quest:side_a', transcript: '“If you’re new, this is for you. Nobody tells you anything at this school, so we will.” Skip and Marina, winter 1993. Three trees that aren’t trees.' },
    { id: 'tape2', title: 'Low Tide, No. 2', if: 'quest:two_fences', transcript: '“There’s a place to stand where the two of them turn into one.” The violet fences by the faculty club.' },
    { id: 'tape3', title: 'Low Tide, No. 3', if: 'tape3', transcript: '“Campus breathes. Put your hand over the grate by the Gilman garage in January and tell me it doesn’t.”' },
    { id: 'tape4', title: 'Low Tide, No. 4', if: 'heard_fight', transcript: '“You said you’d tell them it was yours.” Then twenty-six minutes of nothing.' },
    { id: 'tape5', title: 'For Marina. Not for air.', if: 'tape5', transcript: 'Unplayed when it reached you. What happened next was up to you.' },
  ],
};
