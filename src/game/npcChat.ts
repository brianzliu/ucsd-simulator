import { createPedestrianIdentity } from './characterAppearance';
import { localBriefing, localChoices, localPersona, localReply, type LocalKind } from './localTalk';
import type { ObjectiveView, PedestrianState, StudentState } from '../types/game';
import { STUART_ARTWORKS } from '../world/campusData';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  usedOpenRouter?: boolean;
}

export type StudentArchetype =
  | 'cs_grinder'
  | 'coastal_chill'
  | 'premed_boba'
  | 'sixth_foodie'
  | 'arts_indie'
  | 'commuter_hustler'
  | 'skater_cruiser'
  | 'runner_jogger'
  | 'cyclist_commuter'
  | 'prof_mentor'
  | 'transit_officer'
  | 'coast_local';

export interface NpcPersona {
  id: string;
  /** Set for the people at the gliderport and on the beach. */
  local?: LocalKind;
  name: string;
  role: PedestrianState['role'];
  roleLabel: string;
  archetype: StudentArchetype;
  college: string;
  majorOrDept: string;
  yearOrTitle: string;
  shortMeta: string;
  personality: string;
  greeting: string;
  quickPrompts: [string, string, string];
}

export interface OpenRouterModelOption {
  id: string;
  label: string;
}

export const OPENROUTER_STORAGE_KEY = 'ucsd_sim_openrouter_key';
export const OPENROUTER_MODEL_STORAGE_KEY = 'ucsd_sim_openrouter_model';
export const DEFAULT_OPENROUTER_MODEL = 'google/gemini-2.5-flash';

export const OPENROUTER_MODEL_OPTIONS: readonly OpenRouterModelOption[] = [
  { id: 'google/gemini-2.5-flash', label: 'Google Gemini 2.5 Flash (Default)' },
  { id: 'openai/gpt-4o-mini', label: 'OpenAI GPT-4o Mini' },
  { id: 'anthropic/claude-3.5-haiku', label: 'Anthropic Claude 3.5 Haiku' },
  { id: 'meta-llama/llama-3.3-70b-instruct', label: 'Meta Llama 3.3 70B Instruct' },
];

const UCSD_COLLEGES_SHORT = [
  'Revelle',
  'Muir',
  'Marshall',
  'Warren',
  'ERC',
  'Sixth',
  'Seventh',
  'Eighth',
] as const;

const STUDENT_YEARS = ["'28", "'27", "'26", "'25", 'MS'] as const;

const ARCHETYPE_PROFILES: Record<
  Exclude<
    StudentArchetype,
    'skater_cruiser' | 'runner_jogger' | 'cyclist_commuter' | 'prof_mentor' | 'transit_officer' | 'coast_local'
  >,
  {
    colleges: readonly string[];
    majors: readonly { full: string; short: string }[];
    personality: string;
    greetings: readonly string[];
    choicePools: readonly [string, string, string][];
  }
> = {
  cs_grinder: {
    colleges: ['Warren', 'Sixth', 'Seventh', 'Muir'],
    majors: [
      { full: 'Computer Science & Engineering', short: 'CSE' },
      { full: 'Data Science (HDSI)', short: 'Data Sci' },
      { full: 'Mathematics-Computer Science', short: 'Math-CS' },
      { full: 'Cognitive Science (ML)', short: 'CogSci' },
    ],
    personality:
      'Sleep-deprived STEM student running on yerba mate and dark humor; lives in the CSE basement and Geisel 2nd.',
    greetings: [
      "bro i've been staring at segfaults since 2am, my brain is completely fried.",
      'tell me why the cse basement always smells like cold brew and midterms.',
      'lowkey debating skipping my 4pm discussion just to stare at the ocean for twenty minutes.',
      'wait are you cutting through to geisel or actually trying to survive library walk?',
    ],
    choicePools: [
      ['What class has you cooked right now?', 'Geisel packed or still got seats?', 'Where do you even get caffeine around here?'],
      ['Wait how bad is the quarter pace rn?', 'Any chill spots away from the crowds?', 'Worth walking down to Scripps later?'],
      ['Haha good luck with the code ngl', 'You heading to Price Center or Sixth?', 'Seen anything weird on campus today?'],
    ],
  },
  coastal_chill: {
    colleges: ['Muir', 'Scripps / Muir', 'Seventh', 'Marshall'],
    majors: [
      { full: 'Marine Biology (SIO)', short: 'Marine Bio' },
      { full: 'Environmental Systems', short: 'EnvSys' },
      { full: 'Oceanography', short: 'SIO' },
      { full: 'Urban Studies & Planning', short: 'USP' },
    ],
    personality:
      'Laid-back SoCal local who sneaks in dawn patrol before 9am lecture and hangs around Muir and Scripps.',
    greetings: [
      "yo, wind off the cliffs feels crazy nice today. you heading down toward scripps?",
      "swear half my cardio here is hiking back up from black's beach and pretending i'm not dying.",
      "catching ten minutes of sun before lab. way too nice out to be inside a lecture hall.",
      'dude the marine layer finally burned off—campus actually looks kinda unreal right now.',
    ],
    choicePools: [
      ['How rough is the walk back up from Scripps?', 'Best sunset spot near campus?', 'Got lab or just chilling today?'],
      ['Any good food near Muir or Sixth?', 'People still skating Ridge Walk?', 'Worth checking out Sun God lawn?'],
      ['Lowkey jealous of that schedule ngl', 'How do I get down to the pier from here?', 'Any secret campus shortcuts?'],
    ],
  },
  premed_boba: {
    colleges: ['Revelle', 'Marshall', 'Muir', 'Eighth'],
    majors: [
      { full: 'Molecular & Cell Biology', short: 'MCB' },
      { full: 'Bioengineering', short: 'BioE' },
      { full: 'Neurobiology', short: 'Neuro' },
      { full: 'Human Biology', short: 'HumBio' },
    ],
    personality:
      'Caffeinated premed/bio major permanently holding iced matcha or boba while grinding Anki flashcards.',
    greetings: [
      "i'm on my second iced matcha today and i still have like 400 anki cards left.",
      "please tell me the line at price center isn't wrapped out the door right now.",
      'ochem midterm this week has me questioning every life choice i made since high school.',
      'wait is geisel 8th actually silent today or are people still whispering by the windows?',
    ],
    choicePools: [
      ['Wait where is the best boba / matcha rn?', 'Geisel 8th actually quiet or fake?', 'How you surviving midterms?'],
      ['Price Center food actually hit or nah?', 'What are you studying for?', 'Where do you go to touch grass?'],
      ['Respect the grind tbh', 'Sixth dining better than PC?', 'How late do people stay at Geisel?'],
    ],
  },
  sixth_foodie: {
    colleges: ['Sixth', 'Seventh', 'Marshall', 'Warren'],
    majors: [
      { full: 'Cognitive Science & Design', short: 'CogSci' },
      { full: 'Economics', short: 'Econ' },
      { full: 'International Business', short: 'IntBus' },
      { full: 'Communication', short: 'Comm' },
    ],
    personality:
      'Social, food-motivated Sixth/PC regular who tracks every dining line, boba drop, and rooftop table.',
    greetings: [
      'okay real talk: dirty birds, fan-fan, or just burning dining dollars at sixth?',
      "i walked all the way over here for iced coffee and immediately forgot what building my section's in.",
      'you look like someone who knows whether rooftop at sixth actually has open tables.',
      'half my budget goes to overpriced drinks on library walk and i have zero regrets.',
    ],
    choicePools: [
      ['Okay put me on—what is actually good to eat?', 'Is Price Center crazy busy right now?', 'What are you majoring in?'],
      ['Wait is Sixth really the nicest college?', 'Any quiet study lounges around here?', 'How is the campus coffee situation?'],
      ['Say less, might go grab food rn', 'What do people even do here on weekends?', 'Favorite weird spot on campus?'],
    ],
  },
  arts_indie: {
    colleges: ['Marshall', 'Muir', 'Sixth', 'Revelle'],
    majors: [
      { full: 'Visual Arts & Computing', short: 'VisArts' },
      { full: 'Literature & Writing', short: 'Lit' },
      { full: 'Speculative Design', short: 'Design' },
      { full: 'Music (ICAM)', short: 'ICAM' },
    ],
    personality:
      'Slightly wry, observant arts/design student who notices all the brutalist concrete, Stuart art, and golden hour light.',
    greetings: [
      'every time i walk past fallen star i half expect that little blue house to finally slide off.',
      "idk why everyone speeds down library walk like it's the 5 freeway, i'm just vibing.",
      'just got out of a three-hour studio critique and my eyes need normal sunlight badly.',
      'lowkey love campus right before sunset—makes all the brutalist concrete look kinda cinematic.',
    ],
    choicePools: [
      ['Wait what is the deal with that tilted house?', 'Best spot on campus to just chill?', 'How was studio / class today?'],
      ['Favorite Stuart Collection piece?', 'You ever go to Epstein Amphitheater?', 'Good spot for food nearby?'],
      ['Valid take honestly', 'Where do people hang out at night?', 'Any shortcuts across campus?'],
    ],
  },
  commuter_hustler: {
    colleges: ['Warren', 'ERC', 'Seventh', 'Eighth'],
    majors: [
      { full: 'Mechanical Engineering', short: 'MechE' },
      { full: 'Structural Engineering', short: 'SE' },
      { full: 'Management Science', short: 'MgmtSci' },
      { full: 'Electrical & Computer Eng.', short: 'ECE' },
    ],
    personality:
      'Fast-walking commuter or transfer student who treats campus crossings like an Olympic sport and swears by the Blue Line.',
    greetings: [
      "just sprinted from the blue line trolley so i wouldn't miss attendance, i'm actually cooked.",
      'crossing between warren and revelle in ten minutes should count as an upper-div PE credit.',
      "bro finding an s-spot after 9am is basically folklore, thank god for the trolley.",
      'wait did i just dodge three spin scooters in thirty seconds on library walk?',
    ],
    choicePools: [
      ['Trolley way better than driving here?', 'How bad are the scooters on Library Walk?', 'Where are you rushing to?'],
      ['Best shortcut from Warren to central?', 'Any decent coffee near Pepper Canyon?', 'Wait is parking really that brutal?'],
      ['Haha ten-minute passing period is brutal', 'Where do you study between classes?', 'Ever ride down to Scripps?'],
    ],
  },
};

const SKATER_MAJORS = [
  { full: 'Cognitive Science', short: 'CogSci' },
  { full: 'Computer Science & Engineering', short: 'CSE' },
  { full: 'Visual Arts', short: 'VisArts' },
  { full: 'Urban Studies & Planning', short: 'USP' },
  { full: 'Mechanical Engineering', short: 'MechE' },
] as const;

const SKATER_GREETINGS = [
  "yo my bad, almost clipped your ankle—these library walk pavers are sketchy as hell.",
  'smooth concrete down by warren mall today, you cruising or walking?',
  'security almost flagged me by the muir steps lol, had to bail fast.',
  'just bombing down ridge walk between classes, wind is insane today.',
] as const;

const SKATER_CHOICE_POOLS: readonly [string, string, string][] = [
  ['Where are the smoothest lines on campus?', 'Security actually care about boards?', 'Got class or just skating?'],
  ['Ever bomb the hill down to Scripps?', 'Best spot to chill after a session?', 'Watch out for the brick pavers lol'],
];

const RUNNER_GREETINGS = [
  'sorry just catching my breath—doing a loop from rimac down library walk before section.',
  'legs are cooked after running the ridge walk hills, coastal breeze feels amazing tho.',
  'trying to hit five miles before my next lecture—pace is feeling solid today.',
] as const;

const RUNNER_CHOICE_POOLS: readonly [string, string, string][] = [
  ['Best running loop around UCSD?', 'Do you ever run down to Scripps Beach?', 'How is RIMAC right now?'],
  ['Morning or sunset runs better here?', 'Favorite post-run food spot?', 'Trying to beat a PR today?'],
];

const CYCLIST_GREETINGS = [
  'yo heads up—riding across library walk at noon is basically an obstacle course.',
  'biking from seventh to warren saves my life every single ten-minute passing period.',
  'just praying nobody walks straight out in front of the bike lane today lol.',
] as const;

const CYCLIST_CHOICE_POOLS: readonly [string, string, string][] = [
  ['Best bike routes across campus?', 'Ever get stuck in Library Walk foot traffic?', 'Where do you lock up your bike?'],
  ['Better than taking a Spin scooter?', 'Ever ride down to La Jolla Shores?', 'Watch out for the steep hills!'],
];

const PROFESSOR_DEPTS = [
  { full: 'Computer Science & Engineering', short: 'CSE' },
  { full: 'Scripps Institution of Oceanography', short: 'SIO' },
  { full: 'Cognitive Science', short: 'CogSci' },
  { full: 'Bioengineering', short: 'BioE' },
  { full: 'Structural Engineering', short: 'SE' },
  { full: 'Literature & Humanities', short: 'Lit' },
  { full: 'Mathematics', short: 'Math' },
  { full: 'Visual Arts', short: 'VisArts' },
] as const;

const PROFESSOR_TITLES = [
  'Assistant Prof',
  'Associate Prof',
  'Teaching Prof',
  'Research Fellow',
] as const;

const PROFESSOR_GREETINGS = [
  'Oh hey—escaping my inbox for five minutes to get some air. How is the quarter treating you?',
  'Good timing, I just got out of lecture. Everything clicking this week or are midterms already hitting?',
  'If you were looking for me at office hours, I swear I was on my way back after grabbing coffee.',
  'Always funny watching half of campus sprint up Library Walk right before the :00 bell.',
] as const;

const PROFESSOR_CHOICE_POOLS: readonly [string, string, string][] = [
  ['Any advice for surviving quarter system midterms?', 'What are you working on in your dept?', 'Best quiet spot on campus?'],
  ['Actually read emails or better in office hours?', 'Favorite hidden spot at UCSD?', 'Where do faculty even grab coffee?'],
];

const OFFICER_GREETINGS = [
  "Afternoon. Do me a favor and don't park a Spin scooter sideways across the ramp, alright?",
  'Everybody asks where the secret free parking is. Spoiler: it is called taking the Blue Line.',
  'Quiet shift so far, mostly just watching skaters test their luck on the brick pavers.',
  'Watch the trolley crossings over by Pepper Canyon—that train comes through faster than folks think.',
] as const;

const OFFICER_CHOICE_POOLS: readonly [string, string, string][] = [
  ['Blue Line trolley really the move?', 'Okay to skate or scoot on Library Walk?', 'Worst parking lot on campus?'],
  ['Any fast cut-throughs across campus?', 'Ever actually catch speeders here?', 'How late does campus transit run?'],
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pick<T>(arr: readonly T[], hash: number, salt: number): T {
  const idx = ((hash >>> salt) ^ Math.imul(hash, salt + 1)) >>> 0;
  return arr[idx % arr.length];
}

function formatClock(hoursFloat: number): string {
  const wrapped = ((hoursFloat % 24) + 24) % 24;
  const hh = Math.floor(wrapped);
  const mm = Math.floor((wrapped - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function getTimePeriodLabel(hoursFloat: number): string {
  const h = ((hoursFloat % 24) + 24) % 24;
  if (h < 6) return 'late night';
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  if (h < 20) return 'golden hour';
  return 'night';
}

const STUDENT_ARCHETYPES: readonly Exclude<
  StudentArchetype,
  'skater_cruiser' | 'runner_jogger' | 'cyclist_commuter' | 'prof_mentor' | 'transit_officer' | 'coast_local'
>[] = [
  'cs_grinder',
  'coastal_chill',
  'premed_boba',
  'sixth_foodie',
  'arts_indie',
  'commuter_hustler',
];

/**
 * Deterministically maps a spawned campus pedestrian into a grounded UCSD persona
 * with natural college-student voice and varied interests.
 */
export function generateNpcPersona(ped: PedestrianState): NpcPersona {
  if (ped.local) return localPersona(ped);
  const hash = hashString(`${ped.id}:${ped.role}`);
  const { first, last } = createPedestrianIdentity(ped.id, ped.role);

  if (ped.role === 'professor') {
    const dept = pick(PROFESSOR_DEPTS, hash, 7);
    const title = pick(PROFESSOR_TITLES, hash, 13);
    const college = dept.short === 'SIO' ? 'Scripps' : pick(UCSD_COLLEGES_SHORT, hash, 19);
    const name = `Prof. ${first} ${last}`;
    const greeting = pick(PROFESSOR_GREETINGS, hash, 23);
    return {
      id: ped.id,
      name,
      role: ped.role,
      roleLabel: 'Professor',
      archetype: 'prof_mentor',
      college,
      majorOrDept: dept.full,
      yearOrTitle: title,
      shortMeta: `${dept.short} · ${title}`,
      personality:
        'Warm, slightly dry-humored UCSD faculty member who remembers what undergrad stress feels like.',
      greeting,
      quickPrompts: PROFESSOR_CHOICE_POOLS[0],
    };
  }

  if (ped.role === 'parking_officer') {
    const name = `Officer ${first} ${last}`;
    const greeting = pick(OFFICER_GREETINGS, hash, 11);
    return {
      id: ped.id,
      name,
      role: ped.role,
      roleLabel: 'Campus Transit',
      archetype: 'transit_officer',
      college: 'Transportation Services',
      majorOrDept: 'Campus Mobility',
      yearOrTitle: 'Patrol',
      shortMeta: 'Triton Transit · Patrol',
      personality:
        'Deadpan, surprisingly helpful campus mobility officer who has heard every S-permit excuse alive.',
      greeting,
      quickPrompts: OFFICER_CHOICE_POOLS[0],
    };
  }

  if (ped.role === 'skater') {
    const college = pick(UCSD_COLLEGES_SHORT, hash, 9);
    const major = pick(SKATER_MAJORS, hash, 14);
    const year = pick(STUDENT_YEARS, hash, 21);
    const name = `${first} ${last}`;
    const greeting = pick(SKATER_GREETINGS, hash, 5);
    return {
      id: ped.id,
      name,
      role: ped.role,
      roleLabel: 'Skater',
      archetype: 'skater_cruiser',
      college,
      majorOrDept: major.full,
      yearOrTitle: year,
      shortMeta: `${college} · ${major.short} ${year}`,
      personality:
        'Casual UCSD skater dodging bricks on Library Walk and hunting smooth concrete from Ridge Walk to Warren.',
      greeting,
      quickPrompts: SKATER_CHOICE_POOLS[0],
    };
  }

  if (ped.role === 'runner') {
    const college = pick(UCSD_COLLEGES_SHORT, hash, 9);
    const major = pick(SKATER_MAJORS, hash, 14);
    const year = pick(STUDENT_YEARS, hash, 21);
    return {
      id: ped.id,
      name: `${first} ${last}`,
      role: ped.role,
      roleLabel: 'Runner',
      archetype: 'runner_jogger',
      college,
      majorOrDept: major.full,
      yearOrTitle: year,
      shortMeta: `${college} · Runner ${year}`,
      personality:
        'Energetic UCSD student runner logging miles around RIMAC, Ridge Walk, and down toward Scripps.',
      greeting: pick(RUNNER_GREETINGS, hash, 5),
      quickPrompts: RUNNER_CHOICE_POOLS[0],
    };
  }

  if (ped.role === 'cyclist') {
    const college = pick(UCSD_COLLEGES_SHORT, hash, 9);
    const major = pick(SKATER_MAJORS, hash, 14);
    const year = pick(STUDENT_YEARS, hash, 21);
    return {
      id: ped.id,
      name: `${first} ${last}`,
      role: ped.role,
      roleLabel: 'Cyclist',
      archetype: 'cyclist_commuter',
      college,
      majorOrDept: major.full,
      yearOrTitle: year,
      shortMeta: `${college} · Cyclist ${year}`,
      personality:
        'Fast-moving UCSD student cyclist commuting between colleges and weaving through campus walkways.',
      greeting: pick(CYCLIST_GREETINGS, hash, 5),
      quickPrompts: CYCLIST_CHOICE_POOLS[0],
    };
  }

  const archetype = pick(STUDENT_ARCHETYPES, hash, 3);
  const profile = ARCHETYPE_PROFILES[archetype];
  const college = pick(profile.colleges, hash, 11);
  const major = pick(profile.majors, hash, 17);
  const year = pick(STUDENT_YEARS, hash, 23);
  const name = `${first} ${last}`;
  const greeting = pick(profile.greetings, hash, 29);

  return {
    id: ped.id,
    name,
    role: ped.role,
    roleLabel: 'Student',
    archetype,
    college,
    majorOrDept: major.full,
    yearOrTitle: year,
    shortMeta: `${college} · ${major.short} ${year}`,
    personality: profile.personality,
    greeting,
    quickPrompts: profile.choicePools[0],
  };
}

/**
 * Returns 3 context-aware, casual student dialogue options for `[1]`, `[2]`, `[3]`,
 * shifting across conversation turns and reacting to mode and quest.
 */
export function getNpcDialogueChoices(
  persona: NpcPersona,
  studentState: StudentState,
  history: readonly ChatMessage[],
  activeObjective?: ObjectiveView | null
): [string, string, string] {
  if (persona.local) {
    const asked = history.filter((m) => m.role === 'user').map((m) => m.content);
    return localChoices(persona.local, persona.id, asked, studentState.mode, activeObjective?.near);
  }
  const userTurns = history.filter((m) => m.role === 'user').length;
  const seed = hashString(`${persona.id}:turn:${userTurns}`);

  let basePool: [string, string, string];
  if (persona.role === 'professor') {
    basePool = [...PROFESSOR_CHOICE_POOLS[userTurns % PROFESSOR_CHOICE_POOLS.length]];
  } else if (persona.role === 'parking_officer') {
    basePool = [...OFFICER_CHOICE_POOLS[userTurns % OFFICER_CHOICE_POOLS.length]];
  } else if (persona.role === 'skater') {
    basePool = [...SKATER_CHOICE_POOLS[userTurns % SKATER_CHOICE_POOLS.length]];
  } else if (persona.role === 'runner') {
    basePool = [...RUNNER_CHOICE_POOLS[userTurns % RUNNER_CHOICE_POOLS.length]];
  } else if (persona.role === 'cyclist') {
    basePool = [...CYCLIST_CHOICE_POOLS[userTurns % CYCLIST_CHOICE_POOLS.length]];
  } else {
    const profile =
      ARCHETYPE_PROFILES[
        persona.archetype as Exclude<
          StudentArchetype,
          'skater_cruiser' | 'runner_jogger' | 'cyclist_commuter' | 'prof_mentor' | 'transit_officer' | 'coast_local'
        >
      ];
    basePool = [...profile.choicePools[userTurns % profile.choicePools.length]];
  }

  // Contextually swap one slot on turn 0/1 when player has a fun mode or active quest
  if (userTurns === 0 && studentState.mode === 'jetpack') {
    basePool[2] = 'Wait, rate the jetpack fit real quick';
  } else if (userTurns === 0 && activeObjective && seed % 2 === 0) {
    basePool[2] = `Quick directions to ${activeObjective.near}?`;
  } else if (
    userTurns === 1 &&
    (studentState.timeOfDayHours >= 18 || studentState.timeOfDayHours < 5)
  ) {
    basePool[1] = 'What is even open this late on campus?';
  }

  return basePool;
}

function buildCampusSystemPrompt(
  persona: NpcPersona,
  studentState: StudentState,
  activeObjective?: ObjectiveView | null
): string {
  const clock = formatClock(studentState.timeOfDayHours);
  const period = getTimePeriodLabel(studentState.timeOfDayHours);
  const artworksList = STUART_ARTWORKS.map((a) => `${a.title} by ${a.artist}`).join(', ');
  const questLine = activeObjective
    ? `The player is in the middle of something: "${activeObjective.title}", near ${activeObjective.near}.`
    : 'The player is roaming campus freely.';

  if (persona.local) {
    return [
      `You are ${persona.name}. ${persona.roleLabel}, ${persona.yearOrTitle}.`,
      persona.personality,
      ...localBriefing(persona.local, studentState.currentDistrictLabel),
      `It is ${clock} (${period}). The player arrived by ${studentState.mode}. ${questLine}`,
      'Reply in 1 to 3 sentences, under 45 words. Never mention being an AI.',
    ].join('\n');
  }

  const voiceRule =
    persona.role === 'professor'
      ? 'Talk like a real, approachable college professor chatting casually on the quad—warm, concise, slightly wry, never stiff or robotic.'
      : persona.role === 'parking_officer'
        ? 'Talk like a dry-humored, helpful UCSD campus transit officer—short, grounded, a little deadpan.'
        : 'Talk like an actual UC San Diego college student chatting between classes—casual, natural, relaxed (contractions, occasional lowercase or natural slang like "lowkey", "honestly", "rn", "cooked" without forcing it). NEVER sound formal, polite-corporate, or like a campus tour brochure.';

  return [
    `You are ${persona.name} (${persona.shortMeta}) at UC San Diego.`,
    `Vibe: ${persona.personality}`,
    `Setting: 1:1 scale UCSD campus in La Jolla. It is ${clock} (${period}) near ${studentState.currentDistrictLabel}.`,
    `The player arrived by ${studentState.mode} and has a ${studentState.gpa.toFixed(2)} GPA. ${questLine}`,
    `Real UCSD places you know: Geisel Library (8th silent vs 2nd social), Price Center (Dirty Birds, Panda, bookstore), Library Walk, Ridge Walk, Sixth (NTPLLN, Fan-Fan, Rooftop), Warren Mall, Jacobs Hall + Fallen Star, CSE basement, Sun God Lawn, RIMAC, Epstein Amphitheater, Blue Line Trolley at Pepper Canyon, Scripps Pier down at SIO. Stuart art: ${artworksList}.`,
    voiceRule,
    `Keep your reply punchy and short: 1 to 3 sentences max (under 45 words) so it fits a compact dialogue widget. Never mention being an AI.`,
  ].join('\n');
}

type Topic =
  | 'jetpack'
  | 'food'
  | 'study'
  | 'classes'
  | 'transport'
  | 'beach'
  | 'art'
  | 'chill'
  | 'directions'
  | 'late'
  | 'react'
  | 'general';

function detectTopic(raw: string): Topic {
  const q = raw.toLowerCase();
  if (q.includes('jetpack')) return 'jetpack';
  if (
    q.includes('food') ||
    q.includes('eat') ||
    q.includes('coffee') ||
    q.includes('caffeine') ||
    q.includes('boba') ||
    q.includes('matcha') ||
    q.includes('price center') ||
    q.includes('dirty birds') ||
    q.includes('sixth dining') ||
    q.includes('dining')
  ) {
    return 'food';
  }
  if (
    q.includes('geisel') ||
    q.includes('study') ||
    q.includes('library') ||
    q.includes('quiet') ||
    q.includes('seats') ||
    q.includes('lounge')
  ) {
    return 'study';
  }
  if (
    q.includes('class') ||
    q.includes('midterm') ||
    q.includes('quarter') ||
    q.includes('major') ||
    q.includes('studying for') ||
    q.includes('studio') ||
    q.includes('lab') ||
    q.includes('cooked') ||
    q.includes('dept') ||
    q.includes('working on') ||
    q.includes('office hours')
  ) {
    return 'classes';
  }
  if (
    q.includes('trolley') ||
    q.includes('blue line') ||
    q.includes('park') ||
    q.includes('scooter') ||
    q.includes('skate') ||
    q.includes('board') ||
    q.includes('lines') ||
    q.includes('security') ||
    q.includes('shortcut') ||
    q.includes('cut-through') ||
    q.includes('transit')
  ) {
    return 'transport';
  }
  if (
    q.includes('pier') ||
    q.includes('scripps') ||
    q.includes('sio') ||
    q.includes('beach') ||
    q.includes('ocean') ||
    q.includes('sunset')
  ) {
    return 'beach';
  }
  if (
    q.includes('art') ||
    q.includes('stuart') ||
    q.includes('sun god') ||
    q.includes('fallen star') ||
    q.includes('tilted') ||
    q.includes('bear') ||
    q.includes('snake')
  ) {
    return 'art';
  }
  if (
    q.includes('chill') ||
    q.includes('hang out') ||
    q.includes('weekend') ||
    q.includes('touch grass') ||
    q.includes('epstein') ||
    q.includes('secret') ||
    q.includes('weird') ||
    q.includes('sixth really')
  ) {
    return 'chill';
  }
  if (q.includes('late') || q.includes('open')) return 'late';
  if (q.includes('directions') || q.includes('directions') || q.includes('mission') || q.includes('where is')) {
    return 'directions';
  }
  if (
    q.includes('haha') ||
    q.includes('valid') ||
    q.includes('respect') ||
    q.includes('say less') ||
    q.includes('jealous') ||
    q.includes('good luck')
  ) {
    return 'react';
  }
  return 'general';
}

function generateOfflineFallbackReply(
  persona: NpcPersona,
  studentState: StudentState,
  userMessage: string,
  history: readonly ChatMessage[],
  activeObjective?: ObjectiveView | null
): string {
  if (persona.local) {
    const said = history.filter((m) => m.role === 'assistant').map((m) => m.content);
    return localReply(persona.local, persona.id, persona.name, userMessage, said, studentState.timeOfDayHours);
  }
  const topic = detectTopic(userMessage);
  const clock = formatClock(studentState.timeOfDayHours);
  const district = studentState.currentDistrictLabel;
  const h = hashString(`${persona.id}:${topic}:${history.length}`);
  const isNight = studentState.timeOfDayHours >= 19 || studentState.timeOfDayHours < 6;

  if (topic === 'jetpack') {
    if (persona.role === 'parking_officer') {
      return "Yeah, pretty sure Transportation Services doesn't have a permit tier for a twin-turbine jetpack. Keep it above the eucalyptus canopies and out of the S-lots.";
    }
    if (persona.role === 'professor') {
      return "Honestly? Beats fighting for parking in Gilman. Just don't blow anyone's midterm papers off the Geisel tables.";
    }
    const lines = [
      "bro casually pulled up in a whole jetpack while i'm walking to section in crocs. 10/10 honestly.",
      "wait is that street-legal on library walk?? kinda want one for my 8am across warren.",
      "ngl if i had a jetpack i'd still manage to be four minutes late to lecture.",
    ];
    return pick(lines, h, 3);
  }

  if (topic === 'directions' && activeObjective) {
    if (persona.role === 'professor' || persona.role === 'parking_officer') {
      return `Heading to ${activeObjective.near}? Follow the blip on your radar or pull up [G]—should be an easy straight shot from ${district}.`;
    }
    return `oh ${activeObjective.near}? yeah just follow your bottom-left radar or hit [G] to drop a pin, it's not far from ${district}.`;
  }

  if (persona.role === 'professor') {
    const profReplies: Record<string, readonly string[]> = {
      classes: [
        `Honestly, the 10-week quarter sneaks up on everyone in ${persona.majorOrDept}. Come to office hours early instead of week 9—I'm usually just sitting there with cold coffee anyway.`,
        `We're knee-deep in grading and grant drafts over in ${persona.majorOrDept}, so walking across ${district} at ${clock} is the best part of my day.`,
      ],
      study: [
        `Geisel 8th floor is great if you want dead silence, just bring a hoodie because the A/C never quits. Or grab a quiet corner over in ${persona.college} if it's slammed.`,
      ],
      food: [
        `Most faculty hide out for espresso away from the main Price Center rush, though Sixth College's spots are surprisingly solid if you don't mind the walk.`,
      ],
      general: [
        `Not bad for ${clock} in ${district}. With a ${studentState.gpa.toFixed(2)} GPA you're holding up better than half my section—just remember to step outside once in a while.`,
      ],
    };
    const pool = profReplies[topic] ?? profReplies.general;
    return pick(pool, h, 5);
  }

  if (persona.role === 'parking_officer') {
    const officerReplies: Record<string, readonly string[]> = {
      transport: [
        `Blue Line Trolley drops you right at Pepper Canyon—beats circling Pangea or Gilman for 40 minutes praying for an S-spot. On Library Walk, keep wheels slow around crowds.`,
        `Ridge Walk and Warren Mall are smooth if you're on wheels, just watch the steep blind corners near ${district} around ${clock}.`,
      ],
      general: [
        `Keeping ${district} moving at ${clock}. Stay clear of the trolley tracks, lock your scooter by a rack, and you won't hear from me.`,
      ],
    };
    const pool = officerReplies[topic] ?? officerReplies.general;
    return pick(pool, h, 7);
  }

  if (persona.role === 'skater') {
    const skaterReplies: Record<string, readonly string[]> = {
      transport: [
        `ridge walk through muir and sixth is buttery, and warren mall is wide open for carving. library walk bricks shake your teeth loose tho.`,
        `campus security mostly chills unless you're bombing crowded steps at noon. stick to smooth concrete around ${district} and you're golden.`,
      ],
      beach: [
        `bombing down la jolla shores toward scripps pier feels crazy fast—just check your speed before the bend, climbing back up sucks.`,
      ],
      chill: [
        `sunset by scripps pier or sitting out on sun god lawn with music. nobody bothers you out there.`,
      ],
      general: [
        `just cruising ${district} before my next class. ${studentState.mode === 'skateboard' ? 'sick board btw—' : ''}watch the cracks near the plaza bricks.`,
      ],
    };
    const pool = skaterReplies[topic] ?? skaterReplies.general;
    return pick(pool, h, 9);
  }

  if (persona.role === 'runner') {
    const runnerReplies: Record<string, readonly string[]> = {
      transport: [
        `rimac loop down ridge walk to ${district} and back is super clean, or down la jolla shores drive if you want ocean views.`,
      ],
      beach: [
        `running down to scripps pier at golden hour is unmatched—just save gas in the tank for the climb back up the hill.`,
      ],
      food: [
        `post-run smoothie or a massive bowl at sixth hits way too good after logging hills all morning.`,
      ],
      general: [
        `logging a quick tempo run through ${district} before section—nothing wakes you up faster than campus hills.`,
      ],
    };
    const pool = runnerReplies[topic] ?? runnerReplies.general;
    return pick(pool, h, 9);
  }

  if (persona.role === 'cyclist') {
    const cyclistReplies: Record<string, readonly string[]> = {
      transport: [
        `bike beats walking or spin scooters easy—ten minutes from warren to muir is light work if library walk isn't packed.`,
      ],
      beach: [
        `rolling down to la jolla shores on a bike feels like flying, just keep both hands on the brakes around the curves.`,
      ],
      general: [
        `just cruising through ${district} on two wheels. lock up by the u-racks near geisel or price center and you're set.`,
      ],
    };
    const pool = cyclistReplies[topic] ?? cyclistReplies.general;
    return pick(pool, h, 9);
  }

  // Diverse UCSD student responses by archetype + topic
  const byTopic: Partial<Record<Topic, Partial<Record<StudentArchetype, readonly string[]>>>> = {
    food: {
      cs_grinder: [
        `sunshine market energy drink and whatever's fastest at price center tbh. dirty birds hits if the line isn't cooked.`,
        `honestly i just grab iced coffee and a bagel before locking myself back in the cse basement.`,
      ],
      premed_boba: [
        `either fan-fan at sixth or tapping out at price center for boba. if i don't get iced matcha before ${clock} i'm falling asleep in lecture.`,
      ],
      sixth_foodie: [
        `sixth dining clears easy—grab bowls at tapestry or hit dirty birds at pc if you've got time. avoid the rush right on the hour tho.`,
        `honestly price center boba + dirty birds fries is the classic move, or rooftop at sixth if you want sun.`,
      ],
      coastal_chill: [
        `taco villa or grabbing something quick at muir/sixth and eating outside. sitting inside pc at ${clock} feels illegal when it's nice out.`,
      ],
      arts_indie: [
        `dirty birds if i'm starving, otherwise just overpriced coffee and sitting somewhere near epstein or sixth.`,
      ],
      commuter_hustler: [
        `whatever has a sub-ten-minute line between ${district} and warren tbh—fan-fan or pc panda usually saves my life.`,
      ],
    },
    study: {
      cs_grinder: [
        `geisel 2nd is basically a social club rn so don't bother if you need focus. 8th floor east wing or cse basement actually lets you lock in.`,
      ],
      premed_boba: [
        `geisel 8th is dead silent if you can actually find an outlet seat, just bring a jacket because it's freezing up there.`,
      ],
      sixth_foodie: [
        `sixth study lounges are way nicer than squeezing into geisel 2nd, plus you're right next to food when your brain quits.`,
      ],
      arts_indie: [
        `i actually like the quieter upper floors of geisel for the ocean view, or just posting up outside near marshall with headphones.`,
      ],
      coastal_chill: [
        `if it's nice like this i'm studying on the grass near muir or over at sixth—fluorescent library lights drain my soul.`,
      ],
      commuter_hustler: [
        `anywhere with outlets between classes—geisel east wing or warren lounges so i don't have to hike across campus twice.`,
      ],
    },
    classes: {
      cs_grinder: [
        `stuck in ${persona.majorOrDept} hell—two programming assignments due midnight and a midterm next week. standard ucsd week tbh.`,
        `just debugging forever in ${persona.majorOrDept}. quarter system leaves zero mercy if you fall behind by like two days.`,
      ],
      premed_boba: [
        `${persona.majorOrDept} is nonstop memorization right now. feels like every week is a midterm week starting week 3.`,
      ],
      coastal_chill: [
        `${persona.majorOrDept} lab is actually kinda fun when we get outside, way better than sitting through 8am slides.`,
      ],
      arts_indie: [
        `studio deadlines in ${persona.majorOrDept} are wild, everyone running on zero sleep pretending their project is intentional.`,
      ],
      sixth_foodie: [
        `${persona.majorOrDept} readings aren't terrible, i just procrastinate until ${clock} and then panic with an iced coffee.`,
      ],
      commuter_hustler: [
        `${persona.majorOrDept} problem sets are brutal this quarter, half my group lives on campus and i'm commuting on the blue line.`,
      ],
    },
    beach: {
      coastal_chill: [
        `head down la jolla shores drive from torrey pines—drops over 100 meters straight to scripps pier. sunset down by the pilings clears everything.`,
      ],
      arts_indie: [
        `walk down toward scripps around golden hour if you can, watching the light hit the pier makes the hike back up worth it.`,
      ],
      cs_grinder: [
        `went down to scripps pier once this quarter and felt my stress drop 50%, then remembered the hill walk back up and stayed in ${district}.`,
      ],
    },
    art: {
      arts_indie: [
        `fallen star on top of jacobs hall is iconic—literally a crooked blue cottage hanging off the 7th floor. sun god in muir and the big stone bear in warren go hard too.`,
      ],
      cs_grinder: [
        `lowkey love walking past the giant stone bear at ebu3b and fallen star on jacobs—makes engineering quad feel slightly less dystopian.`,
      ],
      sixth_foodie: [
        `sun god lawn in muir is the classic hangout, or the tilted blue house on jacobs if you're walking past warren.`,
      ],
    },
    transport: {
      commuter_hustler: [
        `blue line trolley at pepper canyon is undefeated, saves you from s-lot hunger games. and yeah library walk at noon is basically mario kart with spin scooters.`,
      ],
      cs_grinder: [
        `ridge walk is way smoother on wheels than library walk bricks. just watch out at intersections because scooters come flying out of nowhere.`,
      ],
      sixth_foodie: [
        `honestly cutting through sixth and ridge walk beats weaving past tabling tents on library walk at ${clock}.`,
      ],
    },
    chill: {
      sixth_foodie: [
        `sixth actually feels like a real neighborhood ngl—good food, newer buildings, and solid spots to sit outside with friends.`,
      ],
      coastal_chill: [
        `sun god lawn, the eucalyptus grove west of geisel, or just sitting near epstein amphitheater when nobody's rushing around.`,
      ],
      arts_indie: [
        `epstein amphitheater, the grove behind geisel, or down by scripps pier after sunset. campus gets super peaceful once classes clear out.`,
      ],
    },
    late: {
      cs_grinder: [
        `after hours it's pretty much vending machines, geisel grind, or taking the trolley down to utc if you actually want real food.`,
      ],
      sixth_foodie: [
        `late night options get slim fast—check sixth or price center before everything shuts down, otherwise it's utc via blue line.`,
      ],
    },
    react: {
      cs_grinder: [
        `appreciate it lol, pray for my gpa this quarter. catch you around ${district}!`,
      ],
      coastal_chill: [
        `for real tho. enjoy the cruise around ${district}, weather's too good to waste.`,
      ],
      premed_boba: [
        `haha thank you, i genuinely need the good vibes before this quiz. good luck out there!`,
      ],
      sixth_foodie: [
        `right?? anyway if you find a spot with zero line let me know lol.`,
      ],
      arts_indie: [
        `fr. catch you around campus, watch out for the scooter traffic.`,
      ],
      commuter_hustler: [
        `facts. alright don't let the passing period timer catch you slipping.`,
      ],
    },
  };

  const topicPool = byTopic[topic]?.[persona.archetype];
  if (topicPool && topicPool.length > 0) {
    return pick(topicPool, h, 3);
  }

  // Fallback across archetypes for unmatched topics so students still sound authentic
  const genericPool: Record<Topic, readonly string[]> = {
    jetpack: ['bro casually wearing a jetpack on campus, respect.'],
    food: [
      `price center or sixth are your best bets at ${clock}—grab boba or dirty birds before the rush hits.`,
    ],
    study: [
      `geisel 8th if you need real quiet, sixth lounges if you just wanna chill and actually have outlets.`,
    ],
    classes: [
      `${persona.majorOrDept} in ${persona.college} keeps me busy all quarter, honestly just trying to survive till finals.`,
    ],
    transport: [
      `ridge walk is cleanest north-south, and the blue line trolley at pepper canyon beats driving every day of the week.`,
    ],
    beach: [
      `head southwest past torrey pines down to scripps pier—over a 100m drop to the ocean, unbeatable view at sunset.`,
    ],
    art: [
      `check out fallen star hanging off jacobs hall or sun god over in muir—campus art here is weirdly iconic.`,
    ],
    chill: [
      `sun god lawn, the eucalyptus grove near geisel, or down by scripps pier when you need a break from ${district}.`,
    ],
    directions: [
      `check your radar or hit [G] for the full map—you can drop a cyan pin wherever you're heading.`,
    ],
    late: [
      isNight
        ? `pretty late out here in ${district}—most spots wind down soon unless you hop the blue line to utc.`
        : `most spots around pc and sixth are still rolling right now, plenty of time before things close.`,
    ],
    react: [
      `haha yeah just taking it one week at a time over in ${persona.college}.`,
    ],
    general: [
      `just surviving ${clock} in ${district} honestly. between ${persona.majorOrDept} work and dodging spin scooters, never a dull walk.`,
      `not much, just crossing ${district} before my next thing in ${persona.college}. ${studentState.mode === 'foot' ? 'smart walking, pavers are chaotic today.' : `clean ${studentState.mode} setup tho.`}`,
      `lowkey just trying to make it through the week in ${persona.college}. campus feels kinda nice right now tho.`,
    ],
  };

  return pick(genericPool[topic], h, 11);
}

/**
 * OpenRouter-backed NPC conversation client with authentic UCSD offline fallback.
 * Never hardcodes API keys: reads from localStorage or VITE_OPENROUTER_API_KEY.
 */
export class OpenRouterNpcChatClient {
  getApiKey(): string {
    try {
      const stored = window.localStorage.getItem(OPENROUTER_STORAGE_KEY);
      if (stored && stored.trim().length > 0) {
        return stored.trim();
      }
    } catch {
      // Ignore storage access errors
    }
    const envKey = (import.meta as unknown as { env?: Record<string, string> }).env
      ?.VITE_OPENROUTER_API_KEY;
    return typeof envKey === 'string' ? envKey.trim() : '';
  }

  setApiKey(key: string): void {
    const trimmed = key.trim();
    try {
      if (trimmed.length > 0) {
        window.localStorage.setItem(OPENROUTER_STORAGE_KEY, trimmed);
      } else {
        window.localStorage.removeItem(OPENROUTER_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }

  hasApiKey(): boolean {
    return this.getApiKey().length > 0;
  }

  getModel(): string {
    try {
      const stored = window.localStorage.getItem(OPENROUTER_MODEL_STORAGE_KEY);
      if (stored && stored.trim().length > 0) {
        return stored.trim();
      }
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_OPENROUTER_MODEL;
  }

  setModel(model: string): void {
    const trimmed = model.trim();
    try {
      if (trimmed.length > 0) {
        window.localStorage.setItem(OPENROUTER_MODEL_STORAGE_KEY, trimmed);
      } else {
        window.localStorage.setItem(OPENROUTER_MODEL_STORAGE_KEY, DEFAULT_OPENROUTER_MODEL);
      }
    } catch {
      // Ignore storage errors
    }
  }

  async sendMessage(
    persona: NpcPersona,
    studentState: StudentState,
    history: readonly ChatMessage[],
    userMessage: string,
    activeObjective?: ObjectiveView | null
  ): Promise<{ reply: string; usedOpenRouter: boolean; errorNote?: string }> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      const fallback = generateOfflineFallbackReply(
        persona,
        studentState,
        userMessage,
        history,
        activeObjective
      );
      return {
        reply: fallback,
        usedOpenRouter: false,
      };
    }

    const model = this.getModel();
    const systemPrompt = buildCampusSystemPrompt(persona, studentState, activeObjective);
    const recentHistory = history.slice(-10).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const payload = {
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        ...recentHistory,
        { role: 'user', content: userMessage },
      ],
      max_tokens: 180,
      temperature: 0.9,
    };

    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer':
            typeof window !== 'undefined' ? window.location.origin : 'https://ucsd.edu',
          'X-Title': 'UC San Diego 1:1 Campus Simulator',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        const shortErr = errText.slice(0, 100).replace(/\s+/g, ' ').trim();
        const fallback = generateOfflineFallbackReply(
          persona,
          studentState,
          userMessage,
          history,
          activeObjective
        );
        return {
          reply: fallback,
          usedOpenRouter: false,
          errorNote: `OpenRouter HTTP ${response.status}${shortErr ? `: ${shortErr}` : ''}`,
        };
      }

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const rawReply = data.choices?.[0]?.message?.content?.trim();
      if (!rawReply) {
        const fallback = generateOfflineFallbackReply(
          persona,
          studentState,
          userMessage,
          history,
          activeObjective
        );
        return {
          reply: fallback,
          usedOpenRouter: false,
          errorNote: 'OpenRouter returned an empty response',
        };
      }

      return {
        reply: rawReply,
        usedOpenRouter: true,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error';
      const fallback = generateOfflineFallbackReply(
        persona,
        studentState,
        userMessage,
        history,
        activeObjective
      );
      return {
        reply: fallback,
        usedOpenRouter: false,
        errorNote: `OpenRouter unavailable (${msg})`,
      };
    }
  }
}
